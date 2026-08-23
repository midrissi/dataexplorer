import { getActiveConsoleLimit } from '~/lib/log-retention'
import {
  type ConsoleLogLevel,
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
  const limit = getActiveConsoleLimit()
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

  const store = useConsoleStore.getState()

  for (const item of pending.values()) {
    if (item.kind === 'file') {
      store.append({
        id: item.id,
        timestamp: item.timestamp,
        level: 'file',
        message: `${item.details.method} ${item.details.path}`,
        file: item.details,
      })
    } else {
      store.append({
        id: item.id,
        timestamp: item.timestamp,
        level: 'network',
        message: `${item.details.method} ${item.details.url}`,
        network: item.details,
      })
    }
  }
  pending.clear()

  for (const patch of leftoverPatches.splice(0)) {
    if (patch.kind === 'file-patch') store.updateFile(patch.id, patch.patch)
    else store.updateNetwork(patch.id, patch.patch)
  }

  for (const message of messages.splice(0)) {
    store.append({
      level: message.level,
      message: message.message,
      args: message.args,
    })
  }
}

export function resetConsoleLogQueueForTests(): void {
  pending.clear()
  leftoverPatches.length = 0
  messages.length = 0
  flushConsoleLogQueue()
}
