import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { clampLogRetentionLimit, getActiveConsoleLimit } from '~/lib/log-retention'

export type ConsoleLogLevel = 'log' | 'info' | 'warn' | 'error' | 'network' | 'file'
export type ConsoleFilter = 'all' | ConsoleLogLevel

export type NetworkDetails = {
  method: string
  url: string
  status?: number
  statusText?: string
  durationMs: number
  responseSizeBytes?: number
  requestHeaders: Record<string, string>
  responseHeaders?: Record<string, string>
  requestBody?: unknown
  responseBody?: unknown
  error?: unknown
  /** True while the fetch is in flight. */
  pending?: boolean
  /** True when the request was aborted by the user (not a transport error). */
  cancelled?: boolean
}

export type FileIoMethod = 'READ' | 'LIST' | 'STAT' | 'WRITE' | 'DELETE'

export type FileIoDetails = {
  method: FileIoMethod
  /** Relative path inside the trusted folder (`/filters/a.json`), or absolute if unmatched. */
  path: string
  /** Trusted-folder alias, shown like a network host. */
  folder?: string
  absolutePath?: string
  durationMs: number
  sizeBytes?: number
  itemCount?: number
  mime?: string
  error?: unknown
  /** True while the filesystem call is in flight. */
  pending?: boolean
}

export type ConsoleEntry = {
  id: string
  timestamp: number
  level: ConsoleLogLevel
  message: unknown
  args?: unknown[]
  network?: NetworkDetails
  file?: FileIoDetails
}

type NewConsoleEntry = Omit<ConsoleEntry, 'id' | 'timestamp'> &
  Partial<Pick<ConsoleEntry, 'id' | 'timestamp'>>

type ConsoleState = {
  entries: ConsoleEntry[]
  filter: ConsoleFilter
  /** Running count of `error` rows (avoids scanning `entries` in the chrome). */
  errorCount: number
  /** Running count of `warn` rows. */
  warnCount: number
  /** When true, network row paths show percent-decoded query strings. */
  showDecodedUrls: boolean
  append: (entry: NewConsoleEntry) => void
  updateNetwork: (id: string, patch: Partial<NetworkDetails>) => void
  updateFile: (id: string, patch: Partial<FileIoDetails>) => void
  remove: (id: string) => void
  clear: () => void
  setFilter: (filter: ConsoleFilter) => void
  setShowDecodedUrls: (showDecodedUrls: boolean) => void
}

function countsFromEntries(entries: ConsoleEntry[]): { errorCount: number; warnCount: number } {
  let errorCount = 0
  let warnCount = 0
  for (const entry of entries) {
    if (entry.level === 'error') errorCount += 1
    else if (entry.level === 'warn') warnCount += 1
  }
  return { errorCount, warnCount }
}

/** @deprecated Prefer settings `consoleLimit` (default 50). Kept for tests/importers. */
export const MAX_CONSOLE_ENTRIES = 50

function createEntryId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

export { createEntryId }

/** Trim in-memory console entries after the retention setting changes. */
export function trimConsoleEntries(limit: number): void {
  const max = clampLogRetentionLimit(limit)
  useConsoleStore.setState((state) => {
    if (state.entries.length <= max) return state
    const entries = state.entries.slice(-max)
    return { entries, ...countsFromEntries(entries) }
  })
}

export const useConsoleStore = create<ConsoleState>()(
  persist(
    (set) => ({
      entries: [],
      filter: 'all',
      errorCount: 0,
      warnCount: 0,
      showDecodedUrls: false,
      append: (entry) =>
        set((state) => {
          const entries = [
            ...state.entries,
            {
              ...entry,
              id: entry.id ?? createEntryId(),
              timestamp: entry.timestamp ?? Date.now(),
            },
          ].slice(-getActiveConsoleLimit())
          return { entries, ...countsFromEntries(entries) }
        }),
      updateNetwork: (id, patch) =>
        set((state) => ({
          entries: state.entries.map((entry) => {
            if (entry.id !== id || !entry.network) return entry
            const network = { ...entry.network, ...patch }
            return {
              ...entry,
              network,
              message: `${network.method} ${network.url}`,
            }
          }),
        })),
      updateFile: (id, patch) =>
        set((state) => ({
          entries: state.entries.map((entry) => {
            if (entry.id !== id || !entry.file) return entry
            const file = { ...entry.file, ...patch }
            return {
              ...entry,
              file,
              message: `${file.method} ${file.path}`,
            }
          }),
        })),
      remove: (id) =>
        set((state) => {
          const entries = state.entries.filter((entry) => entry.id !== id)
          return { entries, ...countsFromEntries(entries) }
        }),
      clear: () => set({ entries: [], errorCount: 0, warnCount: 0 }),
      setFilter: (filter) => set({ filter }),
      setShowDecodedUrls: (showDecodedUrls) => set({ showDecodedUrls }),
    }),
    {
      name: 'dataexplorer-console-prefs',
      partialize: (state) => ({
        showDecodedUrls: state.showDecodedUrls,
      }),
    }
  )
)
