import type {
  CreateTerminalOptions,
  Disposable,
  Terminal as ExtensionTerminal,
  TerminalProfileContribution,
  TerminalProfileProvider,
  TerminalProfileProviderResult,
} from '@4d/ide-extension-api'
import { toDisposable } from '@4d/ide-extension-api'
import { create } from 'zustand'
import { configurationStore } from '../../services/configuration-store'
import type { NativeBridge } from '../../services/native-bridge'
import { useWorkbenchStore } from '../workbench-store'
import {
  collectLayoutSessionIds,
  createTerminalGroup,
  equalTerminalSizes,
  findGroupContainingSession,
  horizontalLayoutFromSessionIds,
  leafTerminalLayout,
  removeSessionFromGroups,
  resizeTerminalBranch,
  splitTerminalLayout,
  type TerminalGroup,
  type TerminalLayoutNode,
  updateGroupLayout,
  updateTerminalBranchSizes,
} from './terminal-layout'
import {
  appendScrollbackText,
  clearLegacyTerminalSnapshot,
  clearTerminalSnapshot,
  cwdBelongsToProject,
  projectKeyFromRoot,
  readTerminalSnapshot,
  readTerminalSnapshotAfterReload,
  remapSnapshotGroups,
  snapshotFromStore,
  trimScrollback,
  writeTerminalSnapshot,
} from './terminal-persist'
import {
  acquireTerminalXtermHost,
  getTerminalHostSize,
  getTerminalXtermHost,
  isScrollbackSealed,
  sealRestoredScrollback,
  serializeTerminalSession,
} from './terminal-xterm-host'

export const TERMINAL_PANEL_ID = 'workbench.terminal'
export const TERMINAL_SHELL_SETTING = 'terminal.integrated.shell'

export interface TerminalSession {
  id: string
  name: string
  title: string
  cwd: string
  shell: string
  pid?: number | null
  exitCode?: number | null
  /** When true, the PTY process has exited. */
  exited: boolean
  /** Accumulated PTY output for reload / remount. */
  scrollback: string
  /** Last fitted size; restored so unsplit groups are not spawned at 80×24. */
  cols?: number
  rows?: number
}

interface SpawnOpts {
  name?: string
  shell?: string
  args?: string[]
  cwd?: string
  cols?: number
  rows?: number
  /** When true, split beside the active session instead of replacing focus only. */
  split?: boolean
  /** Split beside this session (takes precedence over active when `split` is set). */
  splitBeside?: string
}

interface TerminalStoreState {
  sessions: Map<string, TerminalSession>
  activeSessionId: string | null
  /** Active group's split tree (mirrored from `groups` for renderers). */
  layout: TerminalLayoutNode | null
  /** VS Code-style terminal groups; new (non-split) terminals create a new group. */
  groups: TerminalGroup[]
  activeGroupId: string | null
  /** Project root terminals are bound to (persistence key). */
  projectRoot: string | null
  profileProviders: Map<string, TerminalProfileProvider>
  openListeners: Set<(terminal: ExtensionTerminal) => void>
  closeListeners: Set<(terminal: ExtensionTerminal) => void>
  bridge: NativeBridge | null
}

function syncGroupsState(
  groups: TerminalGroup[],
  activeGroupId: string | null
): Pick<TerminalStoreState, 'groups' | 'activeGroupId' | 'layout'> {
  const active =
    (activeGroupId ? groups.find((group) => group.id === activeGroupId) : null) ?? groups[0] ?? null
  return {
    groups,
    activeGroupId: active?.id ?? null,
    layout: active?.layout ?? null,
  }
}

function basename(path: string): string {
  const normalized = path.replace(/\\/g, '/')
  const parts = normalized.split('/').filter(Boolean)
  return parts[parts.length - 1] ?? path
}

function shellLabel(shell: string): string {
  if (!shell.trim()) return 'shell'
  return basename(shell.replace(/\.exe$/i, ''))
}

/**
 * Snapshots briefly stored the pane title as `shell` (e.g. "zsh - base").
 * Only pass spawnable paths / program names to the PTY backend.
 */
function spawnableShell(shell: string | undefined | null): string | undefined {
  const s = shell?.trim()
  if (!s) return undefined
  // Absolute / drive paths are fine.
  if (s.startsWith('/') || /^[A-Za-z]:[\\/]/.test(s)) return s
  // Title mistake: "zsh - folder"
  if (s.includes(' - ')) return undefined
  // Bare program name without spaces (zsh, bash, pwsh.exe)
  if (!/\s/.test(s)) return s
  return undefined
}

function makeTitle(shell: string, cwd: string, name?: string): string {
  if (name?.trim()) return name.trim()
  return `${shellLabel(shell)} - ${basename(cwd)}`
}

let bridgeRef: NativeBridge | null = null
const sessionUnsubs = new Map<string, () => void>()
/** Dedupes concurrent restore calls (e.g. React Strict Mode double mount). */
let restoreAfterReloadTask: Promise<void> | null = null

export function setTerminalBridge(bridge: NativeBridge | null): void {
  bridgeRef = bridge
  useTerminalStore.setState({ bridge })
  ensureUnloadFlush()
}

/** Flush durable snapshot before the webview unloads (quit or reload). */
let unloadFlushBound = false
function ensureUnloadFlush(): void {
  if (unloadFlushBound || typeof window === 'undefined') return
  unloadFlushBound = true
  const flush = () => {
    try {
      useTerminalStore.getState().flushSnapshot()
    } catch {
      /* ignore */
    }
  }
  window.addEventListener('pagehide', flush)
  window.addEventListener('beforeunload', flush)
}

function getBridge(): NativeBridge {
  const bridge = bridgeRef ?? useTerminalStore.getState().bridge
  if (!bridge?.ptySpawn) {
    throw new Error('Terminal requires desktop 4D Code')
  }
  return bridge
}

function resolveDefaultShell(): string {
  return configurationStore.get<string>(TERMINAL_SHELL_SETTING)?.trim() ?? ''
}

function resolveProjectCwd(kind: 'project' | 'sources' = 'project'): string {
  const project = useWorkbenchStore.getState().project
  if (!project) throw new Error('No project open')
  return kind === 'sources' ? project.sourcesPath : project.rootPath
}

function appendScrollback(sessionId: string, chunk: string): void {
  // While restored scrollback is sealed, shell init must not append clears into the store.
  if (isScrollbackSealed(sessionId)) {
    return
  }
  const sessions = new Map(useTerminalStore.getState().sessions)
  const existing = sessions.get(sessionId)
  if (!existing) return
  sessions.set(sessionId, {
    ...existing,
    scrollback: appendScrollbackText(existing.scrollback, chunk),
  })
  useTerminalStore.setState({ sessions })
}

function resolveIdeTheme(): string {
  if (typeof document === 'undefined') return 'dark'
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light'
}

function sessionPtySize(sessionId: string): { cols?: number; rows?: number } {
  const session = useTerminalStore.getState().sessions.get(sessionId)
  return { cols: session?.cols, rows: session?.rows }
}

/** Subscribe xterm host first so the PTY hub buffer lands in the gate, not the store. */
async function primeSessionHost(sessionId: string): Promise<void> {
  const bridge = bridgeRef ?? useTerminalStore.getState().bridge
  const subscribe = bridge?.ptySubscribeData
  if (!subscribe) return
  const size = sessionPtySize(sessionId)
  await acquireTerminalXtermHost(sessionId, resolveIdeTheme(), {
    onData: (data) => {
      void useTerminalStore.getState().write(sessionId, data)
    },
    onPtyData: (handler) => subscribe(sessionId, handler),
    onGateOpened: (flushed) => {
      if (flushed) appendScrollback(sessionId, flushed)
    },
    cols: size.cols,
    rows: size.rows,
  })
}

function detachSessionListeners(sessionId: string): void {
  sessionUnsubs.get(sessionId)?.()
  sessionUnsubs.delete(sessionId)
}

function attachSessionListeners(sessionId: string): void {
  if (sessionUnsubs.has(sessionId)) return
  const bridge = bridgeRef ?? useTerminalStore.getState().bridge
  if (!bridge?.ptySubscribeData || !bridge.ptySubscribeExit) return
  const unsubData = bridge.ptySubscribeData(sessionId, (data) => {
    appendScrollback(sessionId, data)
    window.dispatchEvent(new CustomEvent('ide-terminal-data', { detail: { sessionId, data } }))
  })
  const unsubExit = bridge.ptySubscribeExit(sessionId, () => {
    // Shell exited — remove the session like VS Code's default dispose-on-exit.
    void useTerminalStore.getState().killSession(sessionId)
  })
  sessionUnsubs.set(sessionId, () => {
    unsubData()
    unsubExit()
  })
}

function wrapTerminal(sessionId: string): ExtensionTerminal {
  const read = () => useTerminalStore.getState().sessions.get(sessionId)
  return {
    get id() {
      return sessionId
    },
    get name() {
      return read()?.name ?? sessionId
    },
    sendText(text: string, addNewLine = true) {
      const payload = addNewLine && !text.endsWith('\n') ? `${text}\n` : text
      void getBridge().ptyWrite?.(sessionId, payload)
    },
    show(preserveFocus = false) {
      useWorkbenchStore.getState().setActivePanel(TERMINAL_PANEL_ID)
      useTerminalStore.getState().setActiveSession(sessionId)
      if (!preserveFocus) {
        window.dispatchEvent(new CustomEvent('ide-terminal-focus', { detail: { sessionId } }))
      }
    },
    hide() {
      window.dispatchEvent(new CustomEvent('ide-terminal-blur'))
    },
    dispose() {
      void useTerminalStore.getState().killSession(sessionId)
    },
  }
}

function emitOpen(sessionId: string): void {
  const terminal = wrapTerminal(sessionId)
  for (const listener of useTerminalStore.getState().openListeners) {
    listener(terminal)
  }
}

function emitClose(sessionId: string): void {
  const terminal = wrapTerminal(sessionId)
  for (const listener of useTerminalStore.getState().closeListeners) {
    listener(terminal)
  }
}

function pruneLayoutToSessions(
  layout: TerminalLayoutNode | null,
  sessionIds: Set<string>
): TerminalLayoutNode | null {
  if (!layout) return null
  if (layout.type === 'leaf') {
    return sessionIds.has(layout.sessionId) ? layout : null
  }
  const children = layout.children
    .map((child) => pruneLayoutToSessions(child, sessionIds))
    .filter((child): child is TerminalLayoutNode => child != null)
  if (children.length === 0) return null
  const [only] = children
  if (children.length === 1 && only) return only
  return {
    ...layout,
    children,
    sizes: equalTerminalSizes(children.length),
  }
}

function pruneGroupsToSessions(groups: TerminalGroup[], sessionIds: Set<string>): TerminalGroup[] {
  const next: TerminalGroup[] = []
  for (const group of groups) {
    const layout = pruneLayoutToSessions(group.layout, sessionIds)
    if (layout) next.push({ ...group, layout })
  }
  return next
}

/** Build groups from snapshot (or fall back to one flat layout of all sessions). */
function groupsFromSnapshot(
  snapshot: ReturnType<typeof readTerminalSnapshot>,
  sessionIds: string[],
  idMap?: Map<string, string>
): { groups: TerminalGroup[]; activeGroupId: string | null } {
  const keep = new Set(sessionIds)
  let groups = idMap ? remapSnapshotGroups(snapshot?.groups, idMap) : [...(snapshot?.groups ?? [])]
  groups = pruneGroupsToSessions(groups, keep)

  if (groups.length === 0) {
    const layout =
      sessionIds.length > 1
        ? horizontalLayoutFromSessionIds(sessionIds)
        : sessionIds[0]
          ? leafTerminalLayout(sessionIds[0])
          : null
    if (layout) groups = [createTerminalGroup(layout)]
  }

  let activeGroupId = snapshot?.activeGroupId ?? null
  if (idMap && snapshot?.activeGroupId && !groups.some((g) => g.id === snapshot.activeGroupId)) {
    // Group ids are stable across cold start; keep if present.
    activeGroupId = groups[0]?.id ?? null
  }
  if (!groups.some((g) => g.id === activeGroupId)) {
    activeGroupId = groups[0]?.id ?? null
  }

  // Prefer group containing the preferred active session.
  const preferredRaw = snapshot?.activeSessionId
  const preferred = preferredRaw ? (idMap?.get(preferredRaw) ?? preferredRaw) : null
  if (preferred) {
    const containing = findGroupContainingSession(groups, preferred)
    if (containing) activeGroupId = containing.id
  }

  return { groups, activeGroupId }
}

interface TerminalStore extends TerminalStoreState {
  setActiveSession: (id: string | null) => void
  adjustBranchSize: (
    branchId: string,
    index: number,
    deltaPx: number,
    containerSize: number
  ) => void
  resetBranchSizes: (branchId: string, childCount: number) => void
  spawnSession: (opts?: SpawnOpts) => Promise<string>
  killSession: (sessionId: string) => Promise<void>
  killActiveSession: () => Promise<void>
  /** Clear the xterm buffer and persisted scrollback for a session. */
  clearSession: (sessionId: string) => void
  markExited: (sessionId: string, exitCode: number) => void
  write: (sessionId: string, data: string) => Promise<void>
  resize: (sessionId: string, cols: number, rows: number) => Promise<void>
  registerProfileProvider: (profileId: string, provider: TerminalProfileProvider) => Disposable
  createTerminalApi: (options?: CreateTerminalOptions) => Promise<ExtensionTerminal>
  getActiveTerminalApi: () => ExtensionTerminal | undefined
  getTerminalsApi: () => ExtensionTerminal[]
  onDidOpenTerminal: (listener: (terminal: ExtensionTerminal) => void) => Disposable
  onDidCloseTerminal: (listener: (terminal: ExtensionTerminal) => void) => Disposable
  listContributedProfiles: () => Array<TerminalProfileContribution & { extensionId: string }>
  resolveProfileSpawn: (
    profileId: string
  ) => Promise<{ shell?: string; args?: string[]; cwd?: string; name?: string }>
  killAll: () => Promise<void>
  /** Persist sessions + scrollback for the active project. */
  flushSnapshot: () => void
  /**
   * Save the current project's terminals, tear down live PTYs, then restore
   * the next project's snapshot (or empty). Pass null when closing.
   */
  switchProject: (nextProjectRoot: string | null) => Promise<void>
  /** Reattach to live PTYs after workbench reload. */
  restoreAfterReload: () => Promise<void>
}

export const useTerminalStore = create<TerminalStore>((set, get) => ({
  sessions: new Map(),
  activeSessionId: null,
  layout: null,
  groups: [],
  activeGroupId: null,
  projectRoot: null as string | null,
  profileProviders: new Map(),
  openListeners: new Set(),
  closeListeners: new Set(),
  bridge: null,

  setActiveSession: (id) => {
    if (!id) {
      set({ activeSessionId: null })
      return
    }
    const group = findGroupContainingSession(get().groups, id)
    if (group) {
      set({ activeSessionId: id, ...syncGroupsState(get().groups, group.id) })
      return
    }
    set({ activeSessionId: id })
  },

  adjustBranchSize: (branchId, index, deltaPx, containerSize) => {
    if (containerSize <= 0) return
    const { layout, groups, activeGroupId } = get()
    if (!layout || !activeGroupId) return
    const nextLayout = resizeTerminalBranch(layout, branchId, index, deltaPx / containerSize)
    set(syncGroupsState(updateGroupLayout(groups, activeGroupId, nextLayout), activeGroupId))
  },

  resetBranchSizes: (branchId, childCount) => {
    const { layout, groups, activeGroupId } = get()
    if (!layout || !activeGroupId) return
    const nextLayout = updateTerminalBranchSizes(layout, branchId, equalTerminalSizes(childCount))
    set(syncGroupsState(updateGroupLayout(groups, activeGroupId, nextLayout), activeGroupId))
  },

  spawnSession: async (opts = {}) => {
    const bridge = getBridge()
    const cwd = opts.cwd?.trim() || resolveProjectCwd('project')
    const shell = opts.shell?.trim() || resolveDefaultShell()
    const spawn = bridge.ptySpawn
    if (!spawn) throw new Error('Terminal requires desktop 4D Code')
    const result = await spawn({
      cwd,
      shell: shell || undefined,
      args: opts.args,
      cols: opts.cols ?? 80,
      rows: opts.rows ?? 24,
    })

    const session: TerminalSession = {
      id: result.sessionId,
      name: opts.name?.trim() || result.title,
      title: makeTitle(
        result.shell || shell || result.title.split(' - ')[0] || 'shell',
        cwd,
        opts.name
      ),
      cwd,
      // Prefer backend-resolved path so cold-start restore can respawn.
      shell: result.shell || shell || shellLabel(result.title),
      pid: result.pid,
      exited: false,
      exitCode: null,
      scrollback: '',
      cols: opts.cols ?? 80,
      rows: opts.rows ?? 24,
    }

    const sessions = new Map(get().sessions)
    sessions.set(session.id, session)

    const splitTarget = opts.splitBeside?.trim() || (opts.split ? get().activeSessionId : null)
    let groups = get().groups
    let activeGroupId = get().activeGroupId

    if (opts.split && splitTarget && sessions.has(splitTarget)) {
      const targetGroup =
        findGroupContainingSession(groups, splitTarget) ??
        (activeGroupId ? groups.find((group) => group.id === activeGroupId) : undefined)
      if (targetGroup) {
        const nextLayout = splitTerminalLayout(targetGroup.layout, splitTarget, session.id, 'right')
        groups = updateGroupLayout(groups, targetGroup.id, nextLayout)
        activeGroupId = targetGroup.id
      } else {
        const group = createTerminalGroup(
          splitTerminalLayout(leafTerminalLayout(splitTarget), splitTarget, session.id, 'right')
        )
        groups = [...groups, group]
        activeGroupId = group.id
      }
    } else {
      // New terminal → new group (preserve existing split groups).
      const group = createTerminalGroup(leafTerminalLayout(session.id))
      groups = [...groups, group]
      activeGroupId = group.id
    }

    set({
      sessions,
      activeSessionId: session.id,
      ...syncGroupsState(groups, activeGroupId),
    })
    // Subscribe the xterm gate before the store listener so shell init is not
    // drained from the hub into scrollback-only (blank pane until remount).
    await primeSessionHost(session.id)
    attachSessionListeners(session.id)
    useWorkbenchStore.getState().setActivePanel(TERMINAL_PANEL_ID)
    emitOpen(session.id)
    get().flushSnapshot()
    return session.id
  },

  killSession: async (sessionId) => {
    const bridge = getBridge()
    const sessions = new Map(get().sessions)
    if (!sessions.has(sessionId)) return
    detachSessionListeners(sessionId)
    const { disposeTerminalXtermHost } = await import('./terminal-xterm-host')
    disposeTerminalXtermHost(sessionId)
    try {
      await bridge.ptyKill?.(sessionId)
    } catch {
      // Session may already have exited.
    }
    sessions.delete(sessionId)
    emitClose(sessionId)

    const prevActiveGroupId = get().activeGroupId
    const groups = removeSessionFromGroups(get().groups, sessionId)

    // Orphans (not in any group) — ignore; keep remaining groups as-is.
    let activeGroupId = prevActiveGroupId
    if (!groups.some((group) => group.id === activeGroupId)) {
      activeGroupId = groups[groups.length - 1]?.id ?? null
    }

    const synced = syncGroupsState(groups, activeGroupId)
    const activeSessionId =
      get().activeSessionId === sessionId
        ? synced.layout
          ? (collectLayoutSessionIds(synced.layout)[0] ?? null)
          : null
        : get().activeSessionId

    set({ sessions, activeSessionId, ...synced })
    if (sessions.size === 0) {
      // User closed every session — do not resurrect them on next launch/reload.
      const root = get().projectRoot
      clearTerminalSnapshot(root)
      // Snapshots written before projectRoot was bound use the global key.
      if (root) clearTerminalSnapshot(null)
      clearLegacyTerminalSnapshot()
    } else {
      get().flushSnapshot()
    }
  },

  killActiveSession: async () => {
    const id = get().activeSessionId
    if (id) await get().killSession(id)
  },

  clearSession: (sessionId) => {
    const session = get().sessions.get(sessionId)
    if (!session) return
    getTerminalXtermHost(sessionId)?.clear()
    const sessions = new Map(get().sessions)
    sessions.set(sessionId, { ...session, scrollback: '' })
    set({ sessions })
    get().flushSnapshot()
  },

  markExited: (sessionId, exitCode) => {
    const sessions = new Map(get().sessions)
    const existing = sessions.get(sessionId)
    if (!existing || existing.exited) return
    sessions.set(sessionId, { ...existing, exited: true, exitCode })
    set({ sessions })
  },

  write: async (sessionId, data) => {
    await getBridge().ptyWrite?.(sessionId, data)
  },

  resize: async (sessionId, cols, rows) => {
    const sessions = new Map(get().sessions)
    const existing = sessions.get(sessionId)
    if (existing && (existing.cols !== cols || existing.rows !== rows)) {
      sessions.set(sessionId, { ...existing, cols, rows })
      set({ sessions })
    }
    await getBridge().ptyResize?.(sessionId, cols, rows)
  },

  registerProfileProvider: (profileId, provider) => {
    const providers = new Map(get().profileProviders)
    providers.set(profileId, provider)
    set({ profileProviders: providers })
    return toDisposable(() => {
      const next = new Map(get().profileProviders)
      next.delete(profileId)
      set({ profileProviders: next })
    })
  },

  listContributedProfiles: () => {
    const manifests = useWorkbenchStore.getState().manifests
    const out: Array<TerminalProfileContribution & { extensionId: string }> = []
    for (const manifest of manifests) {
      for (const profile of manifest.contributes.terminal?.profiles ?? []) {
        out.push({ ...profile, extensionId: manifest.id })
      }
    }
    return out
  },

  resolveProfileSpawn: async (profileId) => {
    const provider = get().profileProviders.get(profileId)
    if (provider) {
      const provided = await provider.provide()
      if (provided) return provided
    }
    const profile = get()
      .listContributedProfiles()
      .find((p) => p.id === profileId)
    if (!profile) return {}
    const cwdKind = profile.cwd ?? 'project'
    return {
      shell: profile.shell,
      args: profile.args,
      cwd: resolveProjectCwd(cwdKind),
      name: profile.title,
    }
  },

  createTerminalApi: async (options = {}) => {
    let spawn: SpawnOpts = {
      name: options.name,
      shell: options.shellPath,
      args: options.shellArgs,
      cwd: options.cwd,
    }
    if (options.profileId) {
      const resolved = await get().resolveProfileSpawn(options.profileId)
      spawn = {
        name: options.name ?? resolved.name,
        shell: options.shellPath ?? resolved.shell,
        args: options.shellArgs ?? resolved.args,
        cwd: options.cwd ?? resolved.cwd,
      }
    }
    const id = await get().spawnSession(spawn)
    return wrapTerminal(id)
  },

  getActiveTerminalApi: () => {
    const id = get().activeSessionId
    return id ? wrapTerminal(id) : undefined
  },

  getTerminalsApi: () => [...get().sessions.keys()].map(wrapTerminal),

  onDidOpenTerminal: (listener) => {
    get().openListeners.add(listener)
    return toDisposable(() => get().openListeners.delete(listener))
  },

  onDidCloseTerminal: (listener) => {
    get().closeListeners.add(listener)
    return toDisposable(() => get().closeListeners.delete(listener))
  },

  killAll: async () => {
    const bridge = bridgeRef
    const projectRoot = get().projectRoot
    const ids = [...get().sessions.keys()]
    const { disposeAllTerminalXtermHosts } = await import('./terminal-xterm-host')
    disposeAllTerminalXtermHosts()
    for (const id of ids) {
      detachSessionListeners(id)
      try {
        await bridge?.ptyKill?.(id)
      } catch {
        // ignore
      }
      emitClose(id)
    }
    try {
      await bridge?.ptyKillAll?.()
    } catch {
      // ignore
    }
    clearTerminalSnapshot(projectRoot)
    if (projectRoot) clearTerminalSnapshot(null)
    clearLegacyTerminalSnapshot()
    set({
      sessions: new Map(),
      layout: null,
      groups: [],
      activeGroupId: null,
      activeSessionId: null,
    })
  },

  flushSnapshot: () => {
    const state = get()
    // Skip empty flushes so Strict Mode dispose cannot erase a pending reload snapshot.
    // Intentional "close all" goes through clearTerminalSnapshot in killSession/killAll.
    if (state.sessions.size === 0) return

    // Prefer xterm's serialized buffer (what the user actually sees) over raw PTY appends.
    const sessions = new Map(state.sessions)
    let changed = false
    for (const [id, session] of sessions) {
      const serialized = serializeTerminalSession(id)
      const size = getTerminalHostSize(id)
      const nextScrollback = serialized == null ? session.scrollback : trimScrollback(serialized)
      const nextCols = size?.cols ?? session.cols
      const nextRows = size?.rows ?? session.rows
      if (
        nextScrollback !== session.scrollback ||
        nextCols !== session.cols ||
        nextRows !== session.rows
      ) {
        sessions.set(id, {
          ...session,
          scrollback: nextScrollback,
          cols: nextCols,
          rows: nextRows,
        })
        changed = true
      }
    }
    if (changed) set({ sessions })
    writeTerminalSnapshot(snapshotFromStore(get()), get().projectRoot)
  },

  switchProject: async (nextProjectRoot) => {
    const prevRoot = get().projectRoot
    const nextRoot = nextProjectRoot?.trim() || null
    if (projectKeyFromRoot(prevRoot) === projectKeyFromRoot(nextRoot)) {
      if (!prevRoot && nextRoot) set({ projectRoot: nextRoot })
      return
    }

    // After workbench.reload, restoreAfterReload may reattach live PTYs before a project
    // is bound — adopt them when they already belong to the project being opened.
    if (!prevRoot && nextRoot && get().sessions.size > 0) {
      const sessions = [...get().sessions.values()]
      if (sessions.every((session) => cwdBelongsToProject(session.cwd || '', nextRoot))) {
        set({ projectRoot: nextRoot })
        get().flushSnapshot()
        return
      }
    }

    if (get().sessions.size > 0) {
      get().flushSnapshot()
    }

    const bridge = bridgeRef ?? get().bridge
    const ids = [...get().sessions.keys()]
    const { disposeAllTerminalXtermHosts } = await import('./terminal-xterm-host')
    disposeAllTerminalXtermHosts()
    for (const id of ids) {
      detachSessionListeners(id)
      try {
        await bridge?.ptyKill?.(id)
      } catch {
        // ignore
      }
      emitClose(id)
    }
    try {
      await bridge?.ptyKillAll?.()
    } catch {
      // ignore
    }

    set({
      sessions: new Map(),
      layout: null,
      groups: [],
      activeGroupId: null,
      activeSessionId: null,
      projectRoot: nextRoot,
    })

    if (!nextRoot || !bridge?.ptySpawn) return

    const snapshot = readTerminalSnapshot(nextRoot)
    if (!snapshot || snapshot.sessions.length === 0) return

    const idMap = new Map<string, string>()
    const sessions = new Map<string, TerminalSession>()
    for (const snap of snapshot.sessions) {
      if (snap.exited) continue
      const cwd = snap.cwd?.trim()
      if (!cwd) continue
      const shell = spawnableShell(snap.shell)
      try {
        const result = await bridge.ptySpawn({
          cwd,
          shell,
          cols: snap.cols ?? 80,
          rows: snap.rows ?? 24,
        })
        idMap.set(snap.id, result.sessionId)
        sessions.set(result.sessionId, {
          id: result.sessionId,
          name: snap.name,
          title: snap.title,
          cwd,
          shell: result.shell || shell || snap.shell || shellLabel(result.title),
          pid: result.pid,
          exited: false,
          exitCode: null,
          scrollback: snap.scrollback ?? '',
          cols: snap.cols,
          rows: snap.rows,
        })
      } catch (error) {
        console.warn('[ide] failed to restore terminal session:', snap.title, error)
      }
    }

    if (sessions.size === 0) return

    const rebuilt = groupsFromSnapshot(snapshot, [...sessions.keys()], idMap)
    const preferred =
      snapshot.activeSessionId != null ? (idMap.get(snapshot.activeSessionId) ?? null) : null
    const activeSessionId =
      preferred && sessions.has(preferred)
        ? preferred
        : rebuilt.groups[0]
          ? (collectLayoutSessionIds(rebuilt.groups[0].layout)[0] ?? null)
          : ([...sessions.keys()][0] ?? null)

    set({
      sessions,
      activeSessionId,
      projectRoot: nextRoot,
      ...syncGroupsState(rebuilt.groups, rebuilt.activeGroupId),
    })

    await Promise.all(
      [...sessions.entries()].map(async ([id, session]) => {
        if (session.scrollback) sealRestoredScrollback(id, session.scrollback)
        await primeSessionHost(id)
        attachSessionListeners(id)
      })
    )
    writeTerminalSnapshot(snapshotFromStore(get()), nextRoot)
    for (const id of sessions.keys()) emitOpen(id)
  },

  restoreAfterReload: async () => {
    if (restoreAfterReloadTask) return restoreAfterReloadTask
    ensureUnloadFlush()
    restoreAfterReloadTask = (async () => {
      const bridge = bridgeRef ?? get().bridge
      if (!bridge?.ptyList || !bridge.ptySpawn) {
        return
      }

      let live: Array<{
        sessionId: string
        pid?: number | null
        title: string
        cwd: string
        shell: string
      }> = []
      try {
        live = await bridge.ptyList()
      } catch {
        return
      }

      // Strict Mode remount: store already reattached — keep layout/scrollback, rebind listeners.
      const existing = get().sessions
      if (
        existing.size > 0 &&
        live.length > 0 &&
        live.every((item) => existing.has(item.sessionId))
      ) {
        const { groups } = get()
        const covered = new Set(groups.flatMap((g) => collectLayoutSessionIds(g.layout)))
        // If groups were lost, rebuild from snapshot or a flat fallback.
        const projectRoot = get().projectRoot
        if (live.length > 1 && groups.length === 0) {
          const snapshot = readTerminalSnapshot(projectRoot)
          const rebuilt = groupsFromSnapshot(
            snapshot,
            live.map((item) => item.sessionId)
          )
          set(syncGroupsState(rebuilt.groups, rebuilt.activeGroupId))
        } else if (live.some((item) => !covered.has(item.sessionId))) {
          const snapshot = readTerminalSnapshot(projectRoot)
          const rebuilt = groupsFromSnapshot(
            snapshot,
            live.map((item) => item.sessionId)
          )
          if (rebuilt.groups.length > 0) {
            set(syncGroupsState(rebuilt.groups, rebuilt.activeGroupId ?? get().activeGroupId))
          }
        }
        for (const item of live) attachSessionListeners(item.sessionId)
        if (get().sessions.size > 0) {
          writeTerminalSnapshot(snapshotFromStore(get()), projectRoot)
        }
        return
      }

      let projectRoot = get().projectRoot
      const snapshot = readTerminalSnapshotAfterReload(projectRoot)
      if (!projectRoot && snapshot?.projectRoot) {
        projectRoot = snapshot.projectRoot
        set({ projectRoot })
      }
      if (live.length === 0 && (!snapshot || snapshot.sessions.length === 0)) {
        return
      }

      // Cold start: no live PTYs — respawn from durable snapshot (localStorage).
      if (live.length === 0 && snapshot && snapshot.sessions.length > 0) {
        const idMap = new Map<string, string>()
        const sessions = new Map<string, TerminalSession>()
        const spawn = bridge.ptySpawn

        for (const snap of snapshot.sessions) {
          if (snap.exited) continue
          const cwd = snap.cwd?.trim()
          if (!cwd) continue
          const shell = spawnableShell(snap.shell)
          try {
            const result = await spawn({
              cwd,
              shell,
              cols: snap.cols ?? 80,
              rows: snap.rows ?? 24,
            })
            idMap.set(snap.id, result.sessionId)
            sessions.set(result.sessionId, {
              id: result.sessionId,
              name: snap.name,
              title: snap.title,
              cwd,
              shell: result.shell || shell || snap.shell || shellLabel(result.title),
              pid: result.pid,
              exited: false,
              exitCode: null,
              scrollback: snap.scrollback ?? '',
              cols: snap.cols,
              rows: snap.rows,
            })
          } catch (error) {
            console.warn('[ide] failed to restore terminal session:', snap.title, error)
          }
        }

        if (sessions.size === 0) return

        const rebuilt = groupsFromSnapshot(snapshot, [...sessions.keys()], idMap)
        const preferred =
          snapshot.activeSessionId != null ? (idMap.get(snapshot.activeSessionId) ?? null) : null
        const activeSessionId =
          preferred && sessions.has(preferred)
            ? preferred
            : rebuilt.groups[0]
              ? (collectLayoutSessionIds(rebuilt.groups[0].layout)[0] ?? null)
              : ([...sessions.keys()][0] ?? null)

        set({
          sessions,
          activeSessionId,
          ...syncGroupsState(rebuilt.groups, rebuilt.activeGroupId),
        })
        // Seal + prime hosts before store listeners so shell clears buffer in the gate.
        await Promise.all(
          [...sessions.entries()].map(async ([id, session]) => {
            if (session.scrollback) sealRestoredScrollback(id, session.scrollback)
            await primeSessionHost(id)
            attachSessionListeners(id)
          })
        )
        writeTerminalSnapshot(snapshotFromStore(get()), projectRoot)
        useWorkbenchStore.getState().setActivePanel(TERMINAL_PANEL_ID)
        for (const id of sessions.keys()) emitOpen(id)
        return
      }

      const liveIds = new Set(live.map((item) => item.sessionId))
      const snapById = new Map(snapshot?.sessions.map((s) => [s.id, s]) ?? [])
      const sessions = new Map<string, TerminalSession>()

      for (const item of live) {
        const snap = snapById.get(item.sessionId)
        sessions.set(item.sessionId, {
          id: item.sessionId,
          name: snap?.name ?? item.title,
          title: snap?.title ?? item.title,
          cwd: snap?.cwd ?? item.cwd,
          shell: snap?.shell ?? item.shell,
          pid: item.pid ?? snap?.pid,
          exited: false,
          exitCode: null,
          scrollback: snap?.scrollback ?? '',
          cols: snap?.cols,
          rows: snap?.rows,
        })
      }

      // Keep exited sessions from prior groups so split trees stay intact.
      const priorIds = new Set(
        (snapshot?.groups ?? []).flatMap((g) => collectLayoutSessionIds(g.layout))
      )
      if (snapshot) {
        for (const snap of snapshot.sessions) {
          if (sessions.has(snap.id)) continue
          if (!priorIds.has(snap.id) && !snap.scrollback) continue
          sessions.set(snap.id, {
            id: snap.id,
            name: snap.name,
            title: snap.title,
            cwd: snap.cwd,
            shell: snap.shell,
            pid: snap.pid,
            exited: true,
            exitCode: snap.exitCode ?? -1,
            scrollback: snap.scrollback,
            cols: snap.cols,
            rows: snap.rows,
          })
        }
      }

      const rebuilt = groupsFromSnapshot(
        snapshot,
        [...sessions.keys()].filter((id) => liveIds.has(id) || sessions.get(id)?.exited)
      )
      // Prefer live-only groups for the surface; exited leaves may still sit in trees.
      let groups = rebuilt.groups
      if (groups.length === 0 && live.length > 0) {
        const firstLive = live[0]
        const layout =
          live.length > 1
            ? horizontalLayoutFromSessionIds(live.map((item) => item.sessionId))
            : firstLive
              ? leafTerminalLayout(firstLive.sessionId)
              : null
        if (layout) groups = [createTerminalGroup(layout)]
      }

      const preferred = snapshot?.activeSessionId
      const activeSessionId =
        preferred && sessions.has(preferred)
          ? preferred
          : (live[0]?.sessionId ?? [...sessions.keys()][0] ?? null)

      set({
        sessions,
        activeSessionId,
        ...syncGroupsState(groups, rebuilt.activeGroupId),
      })
      await Promise.all(
        [...liveIds].map(async (id) => {
          const sb = sessions.get(id)?.scrollback
          if (sb) sealRestoredScrollback(id, sb)
          await primeSessionHost(id)
          attachSessionListeners(id)
        })
      )
      if (sessions.size > 0) {
        writeTerminalSnapshot(snapshotFromStore(get()), projectRoot)
        useWorkbenchStore.getState().setActivePanel(TERMINAL_PANEL_ID)
      }
    })().finally(() => {
      restoreAfterReloadTask = null
    })
    return restoreAfterReloadTask
  },
}))

export type { TerminalProfileProviderResult }

/** Flush terminal UI state before workbench reload (keeps live PTYs). */
export function flushTerminalSnapshot(): void {
  useTerminalStore.getState().flushSnapshot()
}
