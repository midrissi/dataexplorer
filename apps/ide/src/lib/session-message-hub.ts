type MessageHandler = (message: string) => void

function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
}

export function createSessionMessageHub(eventName: string) {
  const buffers = new Map<string, string[]>()
  const handlers = new Map<string, Set<MessageHandler>>()
  let listening: Promise<void> | null = null

  function ensureListening(): Promise<void> {
    if (listening) return listening
    listening = (async () => {
      if (!isTauriRuntime()) return
      const { listen } = await import('@tauri-apps/api/event')
      await listen<{ sessionId: string; message: string }>(eventName, (event) => {
        const { sessionId, message } = event.payload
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

    subscribe(sessionId: string, handler: MessageHandler): () => void {
      const set = handlers.get(sessionId) ?? new Set<MessageHandler>()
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
