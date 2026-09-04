export interface JsonRpcMessage {
  jsonrpc: '2.0'
  id?: number | string
  method?: string
  params?: unknown
  result?: unknown
  error?: { code: number; message: string; data?: unknown }
}

export interface TransportAdapter {
  send(message: JsonRpcMessage): Promise<void>
  onMessage(handler: (message: JsonRpcMessage) => void): () => void
}

let nextId = 1

export class JsonRpcTransport {
  private readonly pending = new Map<
    number | string,
    {
      resolve: (value: unknown) => void
      reject: (error: Error) => void
    }
  >()
  private readonly requestHandlers = new Map<
    string,
    (params: unknown) => Promise<unknown> | unknown
  >()

  constructor(private readonly adapter: TransportAdapter) {
    this.adapter.onMessage((message) => this.handleMessage(message))
  }

  async request(method: string, params?: unknown, timeoutMs = 60_000): Promise<unknown> {
    const id = nextId++
    const message: JsonRpcMessage = { jsonrpc: '2.0', id, method, params }
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (!this.pending.has(id)) return
        this.pending.delete(id)
        reject(new Error(`LSP request timed out: ${method}`))
      }, timeoutMs)

      this.pending.set(id, {
        resolve: (value) => {
          clearTimeout(timer)
          resolve(value)
        },
        reject: (error) => {
          clearTimeout(timer)
          reject(error)
        },
      })
      void this.adapter.send(message).catch((error) => {
        clearTimeout(timer)
        this.pending.delete(id)
        reject(error instanceof Error ? error : new Error(String(error)))
      })
    })
  }

  async notify(method: string, params?: unknown): Promise<void> {
    await this.adapter.send({ jsonrpc: '2.0', method, params })
  }

  onNotification(method: string, handler: (params: unknown) => void): () => void {
    return this.adapter.onMessage((message) => {
      if (message.method === method && message.id === undefined) {
        handler(message.params)
      }
    })
  }

  /** Handle server → client requests (e.g. `workspace/diagnostic/refresh`). */
  onRequest(method: string, handler: (params: unknown) => Promise<unknown> | unknown): () => void {
    this.requestHandlers.set(method, handler)
    return () => {
      if (this.requestHandlers.get(method) === handler) {
        this.requestHandlers.delete(method)
      }
    }
  }

  private handleMessage(message: JsonRpcMessage): void {
    if (message.id !== undefined && (message.result !== undefined || message.error !== undefined)) {
      const pending = this.pending.get(message.id)
      if (!pending) return
      this.pending.delete(message.id)
      if (message.error) {
        const detail = message.error.message?.trim()
        const code = message.error.code
        pending.reject(
          new Error(detail || (code != null ? `LSP error ${code}` : 'LSP request failed'))
        )
      } else {
        pending.resolve(message.result)
      }
      return
    }

    if (message.method && message.id !== undefined) {
      const handler = this.requestHandlers.get(message.method)
      const id = message.id
      if (!handler) {
        void this.adapter.send({
          jsonrpc: '2.0',
          id,
          error: { code: -32601, message: `Method not found: ${message.method}` },
        })
        return
      }
      void Promise.resolve(handler(message.params)).then(
        (result) => {
          void this.adapter.send({ jsonrpc: '2.0', id, result: result ?? null })
        },
        (error) => {
          void this.adapter.send({
            jsonrpc: '2.0',
            id,
            error: {
              code: -32603,
              message: error instanceof Error ? error.message : String(error),
            },
          })
        }
      )
    }
  }
}
