import {
  enqueueConsoleMessage,
  enqueueFileStart,
  enqueueFileUpdate,
  enqueueNetworkStart,
  enqueueNetworkUpdate,
} from '~/lib/console-log-queue'
import {
  type ConsoleLogLevel,
  createEntryId,
  type FileIoDetails,
  type NetworkDetails,
  useConsoleStore,
} from '~/store/console'

export const consoleService = {
  log: (...values: unknown[]) => {
    const [message, ...args] = values
    enqueueConsoleMessage('log', message, args.length > 0 ? args : undefined)
  },
  info: (...values: unknown[]) => {
    const [message, ...args] = values
    enqueueConsoleMessage('info', message, args.length > 0 ? args : undefined)
  },
  warn: (...values: unknown[]) => {
    const [message, ...args] = values
    enqueueConsoleMessage('warn', message, args.length > 0 ? args : undefined)
  },
  error: (...values: unknown[]) => {
    const [message, ...args] = values
    enqueueConsoleMessage('error', message, args.length > 0 ? args : undefined)
  },
  /** Append a completed (or failed) network entry. Prefer start/update for in-flight logging. */
  network: (details: NetworkDetails) => {
    const id = createEntryId()
    enqueueNetworkStart(id, details)
    enqueueNetworkUpdate(id, { pending: details.pending ?? false, cancelled: details.cancelled })
    return id
  },
  /** Create a pending network row as soon as the request is sent. Returns the entry id. */
  networkStart: (
    details: Omit<NetworkDetails, 'pending' | 'cancelled' | 'durationMs'> & {
      durationMs?: number
    }
  ): string => {
    const id = createEntryId()
    enqueueNetworkStart(id, details)
    return id
  },
  networkUpdate: (id: string, patch: Partial<NetworkDetails>) => enqueueNetworkUpdate(id, patch),
  /** Append a completed (or failed) trusted-file I/O entry. Prefer start/update for in-flight logging. */
  file: (details: FileIoDetails) => {
    const id = createEntryId()
    enqueueFileStart(id, details)
    enqueueFileUpdate(id, { pending: details.pending ?? false })
    return id
  },
  fileStart: (
    details: Omit<FileIoDetails, 'pending' | 'durationMs'> & { durationMs?: number }
  ): string => {
    const id = createEntryId()
    enqueueFileStart(id, details)
    return id
  },
  fileUpdate: (id: string, patch: Partial<FileIoDetails>) => enqueueFileUpdate(id, patch),
  clear: () => useConsoleStore.getState().clear(),
}

export type { ConsoleLogLevel }
