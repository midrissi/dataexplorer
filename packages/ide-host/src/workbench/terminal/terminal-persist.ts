import { createTerminalGroup, type TerminalGroup, type TerminalLayoutNode } from './terminal-layout'
import type { TerminalSession } from './terminal-store'

const LEGACY_SNAPSHOT_KEY = '4d-ide:terminal-snapshot'
const SNAPSHOT_KEY_PREFIX = '4d-ide:terminal-snapshot:project:'
const SNAPSHOT_VERSION = 2 as const
export const MAX_SCROLLBACK_CHARS = 512_000

export interface TerminalSnapshotSession {
  id: string
  name: string
  title: string
  cwd: string
  shell: string
  pid?: number | null
  exited: boolean
  exitCode?: number | null
  scrollback: string
  /** Last fitted PTY size (restored so a full-width group is not spawned at 80×24). */
  cols?: number
  rows?: number
}

export interface TerminalSnapshot {
  version: typeof SNAPSHOT_VERSION | 1
  /** Project root this snapshot belongs to (v2+ project-scoped keys). */
  projectRoot?: string | null
  activeSessionId: string | null
  /** @deprecated v1 — migrated into `groups` on read */
  layout?: TerminalLayoutNode | null
  /** Active group id (v2). */
  activeGroupId?: string | null
  /** VS Code-style groups; each owns a split tree (v2). */
  groups?: TerminalGroup[]
  sessions: TerminalSnapshotSession[]
}

export function projectKeyFromRoot(rootPath: string | null | undefined): string {
  const trimmed = rootPath?.trim()
  return trimmed && trimmed.length > 0 ? trimmed : 'global'
}

function snapshotStorageKey(projectKey: string): string {
  return `${SNAPSHOT_KEY_PREFIX}${projectKey}`
}

export function trimScrollback(text: string, max = MAX_SCROLLBACK_CHARS): string {
  if (text.length <= max) return text
  return text.slice(text.length - max)
}

export function appendScrollbackText(existing: string, chunk: string): string {
  return trimScrollback(`${existing}${chunk}`)
}

function normalizeSnapshot(parsed: TerminalSnapshot): TerminalSnapshot | null {
  if (!Array.isArray(parsed.sessions)) return null
  if (parsed.version === 2) {
    const groups = Array.isArray(parsed.groups) ? parsed.groups : []
    return {
      version: 2,
      projectRoot: parsed.projectRoot ?? null,
      activeSessionId: parsed.activeSessionId ?? null,
      activeGroupId: parsed.activeGroupId ?? groups[0]?.id ?? null,
      groups,
      layout: null,
      sessions: parsed.sessions,
    }
  }
  if (parsed.version === 1) {
    // Migrate single layout tree → one group.
    const layout = parsed.layout ?? null
    const groups = layout ? [createTerminalGroup(layout, 'term-group-migrated')] : []
    return {
      version: 2,
      projectRoot: parsed.projectRoot ?? null,
      activeSessionId: parsed.activeSessionId ?? null,
      activeGroupId: groups[0]?.id ?? null,
      groups,
      layout: null,
      sessions: parsed.sessions,
    }
  }
  return null
}

function parseSnapshot(raw: string | null): TerminalSnapshot | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as TerminalSnapshot
    return normalizeSnapshot(parsed)
  } catch {
    return null
  }
}

function readFrom(storage: Storage | undefined, key: string): TerminalSnapshot | null {
  if (!storage) return null
  try {
    return parseSnapshot(storage.getItem(key))
  } catch {
    return null
  }
}

function writeTo(storage: Storage | undefined, key: string, raw: string): void {
  if (!storage) return
  try {
    storage.setItem(key, raw)
  } catch {
    /* quota / private mode */
  }
}

function removeFrom(storage: Storage | undefined, key: string): void {
  if (!storage) return
  try {
    storage.removeItem(key)
  } catch {
    /* ignore */
  }
}

function sessionStore(): Storage | undefined {
  try {
    return typeof sessionStorage !== 'undefined' ? sessionStorage : undefined
  } catch {
    return undefined
  }
}

function localStore(): Storage | undefined {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : undefined
  } catch {
    return undefined
  }
}

export function cwdBelongsToProject(cwd: string, projectRoot: string): boolean {
  const root = projectRoot.replace(/\\/g, '/').replace(/\/+$/, '')
  const path = cwd.replace(/\\/g, '/')
  return path === root || path.startsWith(`${root}/`)
}

/** Prefer project-scoped snapshot; migrate legacy global key when it matches this project. */
function readLegacyIfMatches(projectRoot: string): TerminalSnapshot | null {
  const legacy =
    readFrom(sessionStore(), LEGACY_SNAPSHOT_KEY) ?? readFrom(localStore(), LEGACY_SNAPSHOT_KEY)
  if (!legacy?.sessions.length) return null
  const matching = legacy.sessions.filter((session) =>
    cwdBelongsToProject(session.cwd || '', projectRoot)
  )
  if (matching.length === 0) return null
  const ids = new Set(matching.map((session) => session.id))
  const groups = (legacy.groups ?? []).filter((group) =>
    // Keep groups that still reference at least one matching session after prune — remap later if needed
    JSON.stringify(group)
      .split('"sessionId":"')
      .some((part) => {
        const id = part.slice(0, part.indexOf('"'))
        return ids.has(id)
      })
  )
  return {
    ...legacy,
    version: 2,
    projectRoot,
    sessions: matching,
    groups: groups.length > 0 ? groups : legacy.groups,
    activeSessionId:
      legacy.activeSessionId && ids.has(legacy.activeSessionId)
        ? legacy.activeSessionId
        : (matching[0]?.id ?? null),
  }
}

/**
 * Persist terminal UI state for a project.
 * - sessionStorage: survives workbench.reload (webview reload)
 * - localStorage: survives full app quit/restart (cold start respawn)
 */
export function writeTerminalSnapshot(
  snapshot: TerminalSnapshot,
  projectRoot?: string | null
): void {
  try {
    const key = snapshotStorageKey(projectKeyFromRoot(projectRoot ?? snapshot.projectRoot))
    // Never clobber a non-empty snapshot with an empty store (Strict Mode remount).
    if (snapshot.sessions.length === 0) {
      const existing = readTerminalSnapshot(projectRoot ?? snapshot.projectRoot)
      if (existing && existing.sessions.length > 0) {
        return
      }
    }
    let groups = snapshot.groups ?? []
    if (groups.length === 0 && snapshot.layout) {
      groups = [createTerminalGroup(snapshot.layout)]
    }
    const normalized: TerminalSnapshot = {
      version: 2,
      projectRoot: projectRoot ?? snapshot.projectRoot ?? null,
      activeSessionId: snapshot.activeSessionId,
      activeGroupId: snapshot.activeGroupId ?? groups[0]?.id ?? null,
      groups,
      sessions: snapshot.sessions,
    }
    const raw = JSON.stringify(normalized)
    writeTo(sessionStore(), key, raw)
    writeTo(localStore(), key, raw)
  } catch {
    /* quota / private mode */
  }
}

function readBestProjectSnapshot(storage: Storage | undefined): TerminalSnapshot | null {
  if (!storage) return null
  let best: TerminalSnapshot | null = null
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index)
    if (!key?.startsWith(SNAPSHOT_KEY_PREFIX)) continue
    const snapshot = readFrom(storage, key)
    if (!snapshot?.sessions.length) continue
    if (
      !best ||
      snapshot.sessions.length > best.sessions.length ||
      (snapshot.sessions.some((session) => session.scrollback.length > 0) &&
        !best.sessions.some((session) => session.scrollback.length > 0))
    ) {
      best = snapshot
    }
  }
  return best
}

export function readTerminalSnapshot(projectRoot?: string | null): TerminalSnapshot | null {
  const projectKey = projectKeyFromRoot(projectRoot)
  const key = snapshotStorageKey(projectKey)
  const fromSession = readFrom(sessionStore(), key)
  const fromLocal = readFrom(localStore(), key)
  // Prefer sessionStorage (freshest after workbench.reload).
  const scoped = fromSession ?? fromLocal
  if (scoped) return scoped

  // One-time migration from the pre-project-scoped global key.
  if (projectRoot && projectRoot !== 'global') {
    const migrated = readLegacyIfMatches(projectRoot)
    if (migrated) {
      writeTerminalSnapshot(migrated, projectRoot)
      return migrated
    }
  }
  return null
}

/** After workbench.reload the store may not know projectRoot yet — pick the freshest scoped snapshot. */
export function readTerminalSnapshotAfterReload(
  projectRoot?: string | null
): TerminalSnapshot | null {
  const direct = readTerminalSnapshot(projectRoot)
  if (direct) return direct
  if (projectRoot) return null
  return readBestProjectSnapshot(sessionStore()) ?? readBestProjectSnapshot(localStore())
}

export function clearTerminalSnapshot(projectRoot?: string | null): void {
  const key = snapshotStorageKey(projectKeyFromRoot(projectRoot))
  removeFrom(sessionStore(), key)
  removeFrom(localStore(), key)
}

/** Remove the legacy unscoped key (call after successful migration or when wiping all). */
export function clearLegacyTerminalSnapshot(): void {
  removeFrom(sessionStore(), LEGACY_SNAPSHOT_KEY)
  removeFrom(localStore(), LEGACY_SNAPSHOT_KEY)
}

export function snapshotFromStore(state: {
  sessions: Map<string, TerminalSession>
  activeSessionId: string | null
  activeGroupId: string | null
  groups: TerminalGroup[]
  layout: TerminalLayoutNode | null
  projectRoot?: string | null
}): TerminalSnapshot {
  return {
    version: 2,
    projectRoot: state.projectRoot ?? null,
    activeSessionId: state.activeSessionId,
    activeGroupId: state.activeGroupId,
    groups: state.groups,
    sessions: [...state.sessions.values()].map((session) => ({
      id: session.id,
      name: session.name,
      title: session.title,
      cwd: session.cwd,
      shell: session.shell,
      pid: session.pid,
      exited: session.exited,
      exitCode: session.exitCode,
      scrollback: session.scrollback,
      cols: session.cols,
      rows: session.rows,
    })),
  }
}

/** Rewrite leaf session ids after cold-start respawn (old PTY ids → new). */
export function remapSnapshotLayout(
  layout: TerminalLayoutNode | null,
  idMap: Map<string, string>
): TerminalLayoutNode | null {
  if (!layout) return null
  if (layout.type === 'leaf') {
    const nextId = idMap.get(layout.sessionId)
    return nextId ? { type: 'leaf', sessionId: nextId } : null
  }
  const children = layout.children
    .map((child) => remapSnapshotLayout(child, idMap))
    .filter((child): child is TerminalLayoutNode => child != null)
  if (children.length === 0) return null
  if (children.length === 1) return children[0] ?? null
  return {
    ...layout,
    children,
    sizes: children.map((_, i) => layout.sizes[i] ?? 1 / children.length),
  }
}

export function remapSnapshotGroups(
  groups: TerminalGroup[] | undefined,
  idMap: Map<string, string>
): TerminalGroup[] {
  if (!groups?.length) return []
  const next: TerminalGroup[] = []
  for (const group of groups) {
    const layout = remapSnapshotLayout(group.layout, idMap)
    if (layout) next.push({ ...group, layout })
  }
  return next
}
