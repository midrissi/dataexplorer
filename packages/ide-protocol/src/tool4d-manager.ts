export interface Tool4dDiscoveryResult {
  path: string | null
  version?: string
}

export interface Tool4dSpawnResult {
  sessionId: string
  port: number
  pid?: number
}

export interface Tool4dManagerAdapter {
  discover(): Promise<Tool4dDiscoveryResult>
  spawn(options: { projectFilePath: string; tool4dPath?: string }): Promise<Tool4dSpawnResult>
  stop(sessionId: string): Promise<void>
  send(sessionId: string, message: string): Promise<void>
  onMessage(sessionId: string, handler: (message: string) => void): () => void
}

export class Tool4dManager {
  constructor(private readonly adapter: Tool4dManagerAdapter) {}

  discover(): Promise<Tool4dDiscoveryResult> {
    return this.adapter.discover()
  }

  spawn(options: { projectFilePath: string; tool4dPath?: string }): Promise<Tool4dSpawnResult> {
    return this.adapter.spawn(options)
  }

  stop(sessionId: string): Promise<void> {
    return this.adapter.stop(sessionId)
  }

  createTransport(sessionId: string) {
    return {
      send: async (message: {
        jsonrpc: string
        id?: number | string
        method?: string
        params?: unknown
      }) => {
        await this.adapter.send(sessionId, JSON.stringify(message))
      },
      onMessage: (
        handler: (message: {
          jsonrpc: '2.0'
          id?: number | string
          method?: string
          params?: unknown
          result?: unknown
          error?: { code: number; message: string }
        }) => void
      ) => {
        return this.adapter.onMessage(sessionId, (raw) => {
          try {
            handler(JSON.parse(raw) as Parameters<typeof handler>[0])
          } catch {
            // ignore malformed frames
          }
        })
      },
    }
  }
}
