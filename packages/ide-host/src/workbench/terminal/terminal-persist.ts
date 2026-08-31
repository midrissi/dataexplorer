import type { TerminalLayoutNode } from './terminal-layout'
import type { TerminalSession } from './terminal-store'

const SNAPSHOT_KEY = '4d-ide:terminal-snapshot'
const SNAPSHOT_VERSION = 1 as const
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
}

export interface TerminalSnapshot {
  version: typeof SNAPSHOT_VERSION
  activeSessionId: string | null
  layout: TerminalLayoutNode | null
  sessions: TerminalSnapshotSession[]
}

export function trimScrollback(text: string, max = MAX_SCROLLBACK_CHARS): string {
  if (text.length <= max) return text
  return text.slice(text.length - max)
}

export function appendScrollbackText(existing: string, chunk: string): string {
  return trimScrollback(`${existing}${chunk}`)
}

export function writeTerminalSnapshot(snapshot: TerminalSnapshot): void {
  try {
    // Never clobber a non-empty reload snapshot with an empty store (Strict Mode
    // remount dispose runs before restore and would wipe layout + scrollback).
    if (snapshot.sessions.length === 0) {
      const existing = readTerminalSnapshot()
      if (existing && existing.sessions.length > 0) return
    }
    sessionStorage.setItem(SNAPSHOT_KEY, JSON.stringify(snapshot))
  } catch {
    /* quota / private mode / non-JSON scrollback */
  }
}

export function readTerminalSnapshot(): TerminalSnapshot | null {
  try {
    const raw = sessionStorage.getItem(SNAPSHOT_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as TerminalSnapshot
    if (parsed?.version !== SNAPSHOT_VERSION || !Array.isArray(parsed.sessions)) return null
    return parsed
  } catch {
    return null
  }
}

export function clearTerminalSnapshot(): void {
  try {
    sessionStorage.removeItem(SNAPSHOT_KEY)
  } catch {
    /* ignore */
  }
}

export function snapshotFromStore(state: {
  sessions: Map<string, TerminalSession>
  activeSessionId: string | null
  layout: TerminalLayoutNode | null
}): TerminalSnapshot {
  return {
    version: SNAPSHOT_VERSION,
    activeSessionId: state.activeSessionId,
    layout: state.layout,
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
    })),
  }
}
