import {
  getActiveConsoleLimit,
  retainLastLogEntries,
  runtimeLogRetentionLimit,
} from '~/lib/log-retention'
import {
  type ConsoleLogLevel,
  createEntryId,
  type FileIoDetails,
  type NetworkDetails,
  useConsoleStore,
} from '~/store/console'
import { useSettingsStore } from '~/store/settings'

type MessageOp = {
  kind: 'message'
  level: Exclude<ConsoleLogLevel, 'network' | 'file'>
  message: unknown
  args?: unknown[]
}

type FileOp = {
  kind: 'file'
  id: string
  details: FileIoDetails
  timestamp: number
}

type NetworkOp = {
  kind: 'network'
  id: string
  details: NetworkDetails
  timestamp: number
}

type FilePatchOp = { kind: 'file-patch'; id: string; patch: Partial<FileIoDetails> }
type NetworkPatchOp = { kind: 'network-patch'; id: string; patch: Partial<NetworkDetails> }

const pending = new Map<string, FileOp | NetworkOp>()
const leftoverPatches: Array<FilePatchOp | NetworkPatchOp> = []
const messages: MessageOp[] = []
let scheduled = false
let idleHandle: number | undefined
let timeoutHandle: ReturnType<typeof setTimeout> | undefined

export function isLogNetworkEnabled(): boolean {
  return useSettingsStore.getState().logNetwork !== false
}

export function isLogFilesystemEnabled(): boolean {
  return useSettingsStore.getState().logFilesystem !== false
}

export function isLogConsoleEnabled(): boolean {
  return useSettingsStore.getState().logConsole !== false
}

function dropOldestIfNeeded(): void {
  const limit = runtimeLogRetentionLimit(getActiveConsoleLimit())
  if (!Number.isFinite(limit)) return
  const queued = messages.length + pending.size + leftoverPatches.length
  if (queued <= limit) return
  if (messages.length > 0) {
    messages.shift()
    return
  }
  const oldest = [...pending.values()].sort((a, b) => a.timestamp - b.timestamp)[0]
  if (oldest) pending.delete(oldest.id)
}

function scheduleFlush(): void {
  if (scheduled) return
  scheduled = true
  const run = () => {
    scheduled = false
    idleHandle = undefined
    timeoutHandle = undefined
    flushConsoleLogQueue()
  }
  const ric = globalThis.requestIdleCallback as
    | ((cb: () => void, opts?: { timeout: number }) => number)
    | undefined
  if (typeof ric === 'function') {
    idleHandle = ric(run, { timeout: 48 })
    return
  }
  timeoutHandle = setTimeout(run, 0)
}

export function enqueueConsoleMessage(
  level: MessageOp['level'],
  message: unknown,
  args?: unknown[]
): void {
  if (!isLogConsoleEnabled()) return
  messages.push({ kind: 'message', level, message, args })
  dropOldestIfNeeded()
  scheduleFlush()
}

export function enqueueFileStart(
  id: string,
  details: Omit<FileIoDetails, 'pending' | 'durationMs'> & { durationMs?: number }
): void {
  if (!isLogFilesystemEnabled()) return
  pending.set(id, {
    kind: 'file',
    id,
    timestamp: Date.now(),
    details: {
      ...details,
      durationMs: details.durationMs ?? 0,
      pending: true,
    },
  })
  dropOldestIfNeeded()
  scheduleFlush()
}

export function enqueueFileUpdate(id: string, patch: Partial<FileIoDetails>): void {
  if (!isLogFilesystemEnabled()) return
  const existing = pending.get(id)
  if (existing?.kind === 'file') {
    existing.details = { ...existing.details, ...patch }
    return
  }
  leftoverPatches.push({ kind: 'file-patch', id, patch })
  scheduleFlush()
}

export function enqueueNetworkStart(
  id: string,
  details: Omit<NetworkDetails, 'pending' | 'cancelled' | 'durationMs'> & {
    durationMs?: number
  }
): void {
  if (!isLogNetworkEnabled()) return
  pending.set(id, {
    kind: 'network',
    id,
    timestamp: Date.now(),
    details: {
      ...details,
      durationMs: details.durationMs ?? 0,
      pending: true,
      cancelled: false,
    },
  })
  dropOldestIfNeeded()
  scheduleFlush()
}

export function enqueueNetworkUpdate(id: string, patch: Partial<NetworkDetails>): void {
  if (!isLogNetworkEnabled()) return
  const existing = pending.get(id)
  if (existing?.kind === 'network') {
    existing.details = { ...existing.details, ...patch }
    return
  }
  leftoverPatches.push({ kind: 'network-patch', id, patch })
  scheduleFlush()
}

/** Apply queued console writes. Tests call this instead of waiting for idle. */
export function flushConsoleLogQueue(): void {
  if (idleHandle != null && typeof cancelIdleCallback === 'function') {
    cancelIdleCallback(idleHandle)
    idleHandle = undefined
  }
  if (timeoutHandle != null) {
    clearTimeout(timeoutHandle)
    timeoutHandle = undefined
  }
  scheduled = false

  const pendingItems = [...pending.values()]
  pending.clear()
  const patches = leftoverPatches.splice(0)
  const messageItems = messages.splice(0)

  if (pendingItems.length === 0 && patches.length === 0 && messageItems.length === 0) return

  const limit = getActiveConsoleLimit()

  useConsoleStore.setState((state) => {
    let entries = state.entries
    let mutated = false

    if (pendingItems.length > 0) {
      mutated = true
      const next = entries.slice()
      for (const item of pendingItems) {
        if (item.kind === 'file') {
          next.push({
            id: item.id,
            timestamp: item.timestamp,
            level: 'file',
            message: `${item.details.method} ${item.details.path}`,
            file: item.details,
          })
        } else {
          next.push({
            id: item.id,
            timestamp: item.timestamp,
            level: 'network',
            message: `${item.details.method} ${item.details.url}`,
            network: item.details,
          })
        }
      }
      entries = retainLastLogEntries(next, limit)
    }

    if (patches.length > 0) {
      const patchById = new Map<string, FilePatchOp | NetworkPatchOp>()
      for (const patch of patches) {
        const prev = patchById.get(patch.id)
        if (!prev) {
          patchById.set(patch.id, patch)
          continue
        }
        // Same id can appear twice (start coalesced elsewhere; leftover patches merge).
        if (prev.kind === patch.kind) {
          patchById.set(patch.id, {
            ...patch,
            patch: { ...prev.patch, ...patch.patch },
          } as FilePatchOp | NetworkPatchOp)
        } else {
          patchById.set(patch.id, patch)
        }
      }

      let mapped = false
      const next = entries.map((entry) => {
        const patch = patchById.get(entry.id)
        if (!patch) return entry
        if (patch.kind === 'file-patch' && entry.file) {
          mapped = true
          const file = { ...entry.file, ...patch.patch }
          return {
            ...entry,
            file,
            message: `${file.method} ${file.path}`,
          }
        }
        if (patch.kind === 'network-patch' && entry.network) {
          mapped = true
          const network = { ...entry.network, ...patch.patch }
          return {
            ...entry,
            network,
            message: `${network.method} ${network.url}`,
          }
        }
        return entry
      })
      if (mapped) {
        mutated = true
        entries = next
      }
    }

    if (messageItems.length > 0) {
      mutated = true
      const next = entries.slice()
      for (const message of messageItems) {
        next.push({
          id: createEntryId(),
          timestamp: Date.now(),
          level: message.level,
          message: message.message,
          args: message.args,
        })
      }
      entries = retainLastLogEntries(next, limit)
    }

    if (!mutated) return state

    let errorCount = 0
    let warnCount = 0
    for (const entry of entries) {
      if (entry.level === 'error') errorCount += 1
      else if (entry.level === 'warn') warnCount += 1
    }
    return { entries, errorCount, warnCount }
  })
}

export function resetConsoleLogQueueForTests(): void {
  pending.clear()
  leftoverPatches.length = 0
  messages.length = 0
  flushConsoleLogQueue()
}
