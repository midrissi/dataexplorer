import { createTerminalGroup, type TerminalGroup, type TerminalLayoutNode } from './terminal-layout'
import type { TerminalSession } from './terminal-store'

const SNAPSHOT_KEY = '4d-ide:terminal-snapshot'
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
  activeSessionId: string | null
  /** @deprecated v1 — migrated into `groups` on read */
  layout?: TerminalLayoutNode | null
  /** Active group id (v2). */
  activeGroupId?: string | null
  /** VS Code-style groups; each owns a split tree (v2). */
  groups?: TerminalGroup[]
  sessions: TerminalSnapshotSession[]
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

function readFrom(storage: Storage | undefined): TerminalSnapshot | null {
  if (!storage) return null
  try {
    return parseSnapshot(storage.getItem(SNAPSHOT_KEY))
  } catch {
    return null
  }
}

function writeTo(storage: Storage | undefined, raw: string): void {
  if (!storage) return
  try {
    storage.setItem(SNAPSHOT_KEY, raw)
  } catch {
    /* quota / private mode */
  }
}

function removeFrom(storage: Storage | undefined): void {
  if (!storage) return
  try {
    storage.removeItem(SNAPSHOT_KEY)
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

/**
 * Persist terminal UI state.
 * - sessionStorage: survives workbench.reload (webview reload)
 * - localStorage: survives full app quit/restart (cold start respawn)
 */
export function writeTerminalSnapshot(snapshot: TerminalSnapshot): void {
  try {
    // Never clobber a non-empty snapshot with an empty store (Strict Mode remount).
    if (snapshot.sessions.length === 0) {
      const existing = readTerminalSnapshot()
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
      activeSessionId: snapshot.activeSessionId,
      activeGroupId: snapshot.activeGroupId ?? groups[0]?.id ?? null,
      groups,
      sessions: snapshot.sessions,
    }
    const raw = JSON.stringify(normalized)
    writeTo(sessionStore(), raw)
    writeTo(localStore(), raw)
  } catch {
    /* quota / private mode */
  }
}

export function readTerminalSnapshot(): TerminalSnapshot | null {
  const fromSession = readFrom(sessionStore())
  const fromLocal = readFrom(localStore())
  // Prefer sessionStorage (freshest after workbench.reload).
  return fromSession ?? fromLocal
}

export function clearTerminalSnapshot(): void {
  removeFrom(sessionStore())
  removeFrom(localStore())
}

export function snapshotFromStore(state: {
  sessions: Map<string, TerminalSession>
  activeSessionId: string | null
  activeGroupId: string | null
  groups: TerminalGroup[]
  layout: TerminalLayoutNode | null
}): TerminalSnapshot {
  return {
    version: 2,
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
