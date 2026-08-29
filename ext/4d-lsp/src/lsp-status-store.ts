export type LspConnectionState =
  | 'idle'
  | 'disabled'
  | 'connecting'
  | 'connected'
  | 'recovering'
  | 'unavailable'

export type LspStatusSnapshot = {
  tool4dPath: string | null
  tool4dOk: boolean | null
  tool4dVersion: string | null
  connection: LspConnectionState
  detail: string | null
  sessionId: string | null
  port: number | null
}

type Listener = () => void

const INITIAL: LspStatusSnapshot = {
  tool4dPath: null,
  tool4dOk: null,
  tool4dVersion: null,
  connection: 'idle',
  detail: null,
  sessionId: null,
  port: null,
}

/** Cached for useSyncExternalStore — must be referentially stable between patches. */
let snapshot: LspStatusSnapshot = INITIAL

const listeners = new Set<Listener>()

function bump(): void {
  for (const listener of listeners) listener()
}

export function getLspStatus(): LspStatusSnapshot {
  return snapshot
}

export function subscribeLspStatus(listener: Listener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function patchLspStatus(partial: Partial<LspStatusSnapshot>): void {
  let changed = false
  for (const key of Object.keys(partial) as Array<keyof LspStatusSnapshot>) {
    if (snapshot[key] !== partial[key]) {
      changed = true
      break
    }
  }
  if (!changed) return
  snapshot = { ...snapshot, ...partial }
  bump()
}

/** Overall indicator for the status light. */
export function lspStatusTone(status: LspStatusSnapshot): 'ok' | 'warn' | 'error' | 'idle' {
  if (status.tool4dOk === false) return 'error'
  switch (status.connection) {
    case 'connected':
      return 'ok'
    case 'recovering':
    case 'connecting':
      return 'warn'
    case 'unavailable':
      return 'error'
    case 'disabled':
      return 'warn'
    default:
      return 'idle'
  }
}
