type MessageHandler<T> = (message: T) => void

function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
}

type SessionPayload = { sessionId: string } & Record<string, unknown>

/**
 * Fan-out Tauri events keyed by `sessionId`.
 * Buffers messages until the first subscriber attaches (covers spawn races).
 */
export function createSessionMessageHub<T = string>(
  eventName: string,
  extract: (payload: SessionPayload) => T = (payload) => payload.message as T
) {
  const buffers = new Map<string, T[]>()
  const handlers = new Map<string, Set<MessageHandler<T>>>()
  let listening: Promise<void> | null = null

  function ensureListening(): Promise<void> {
    if (listening) return listening
    listening = (async () => {
      if (!isTauriRuntime()) return
      const { listen } = await import('@tauri-apps/api/event')
      await listen<SessionPayload>(eventName, (event) => {
        const { sessionId } = event.payload
        if (!sessionId) return
        const message = extract(event.payload)
        const set = handlers.get(sessionId)
        if (set?.size) {
          for (const handler of set) handler(message)
          return
        }
        const pending = buffers.get(sessionId) ?? []
        pending.push(message)
        buffers.set(sessionId, pending)
      })
    })()
    return listening
  }

  return {
    whenReady(): Promise<void> {
      return ensureListening()
    },

    subscribe(sessionId: string, handler: MessageHandler<T>): () => void {
      const set = handlers.get(sessionId) ?? new Set<MessageHandler<T>>()
      set.add(handler)
      handlers.set(sessionId, set)

      void ensureListening().then(() => {
        const pending = buffers.get(sessionId) ?? []
        if (pending.length === 0) return
        buffers.delete(sessionId)
        for (const message of pending) handler(message)
      })

      return () => {
        set.delete(handler)
        if (set.size === 0) handlers.delete(sessionId)
      }
    },

    clear(sessionId: string): void {
      handlers.delete(sessionId)
      buffers.delete(sessionId)
    },
  }
}
