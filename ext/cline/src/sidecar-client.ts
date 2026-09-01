import type { ExtensionContext, ProcessHandle } from '@4d/ide-extension-api'
import { SIDECAR_EXECUTABLE_ID } from './manifest'
import type { AgentMode, SidecarClientMessage, SidecarServerMessage } from './protocol'

export type SidecarListener = (message: SidecarServerMessage) => void

export class ClineSidecarClient {
  private socket: WebSocket | null = null
  private handle: ProcessHandle | null = null
  private readonly listeners = new Set<SidecarListener>()
  private port = 0
  private starting: Promise<void> | null = null

  constructor(private readonly ctx: ExtensionContext) {}

  subscribe(listener: SidecarListener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private emit(message: SidecarServerMessage) {
    for (const listener of this.listeners) listener(message)
  }

  async ensureStarted(options: {
    workspaceRoot: string
    provider: string
    model: string
    apiKey: string
    mode: AgentMode
  }): Promise<void> {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.send({ type: 'hello', ...options })
      return
    }
    if (this.starting) return this.starting
    this.starting = this.start(options)
    try {
      await this.starting
    } finally {
      this.starting = null
    }
  }

  private async start(options: {
    workspaceRoot: string
    provider: string
    model: string
    apiKey: string
    mode: AgentMode
  }): Promise<void> {
    if (!this.ctx.extensionPath) {
      throw new Error('Extension install path is unknown')
    }
    let program = this.ctx.process.resolveExecutable(SIDECAR_EXECUTABLE_ID)
    if (!program) {
      throw new Error('Sidecar executable not found')
    }
    if (!(await this.ctx.fs.exists(program)) && (await this.ctx.fs.exists(`${program}.exe`))) {
      program = `${program}.exe`
    }
    if (!(await this.ctx.fs.exists(program))) {
      throw new Error('Sidecar binary missing')
    }

    this.port = 17_432 + Math.floor(Math.random() * 200)
    let aiPacksJson = '[]'
    try {
      const roots = await this.ctx.ai.resolvePackRootsForSidecar()
      aiPacksJson = JSON.stringify(roots)
    } catch (error) {
      console.error('[cline] resolve AI packs failed:', error)
    }
    this.handle = await this.ctx.process.spawn({
      program,
      args: ['--port', String(this.port)],
      cwd: options.workspaceRoot,
      env: {
        CLINE_4D_PORT: String(this.port),
        CLINE_4D_WORKSPACE: options.workspaceRoot,
        CLINE_4D_EXTENSION_PATH: this.ctx.extensionPath,
        CLINE_4D_AI_PACKS: aiPacksJson,
      },
    })
    this.ctx.subscriptions.push({
      dispose: () => {
        void this.dispose()
      },
    })

    await waitForPort(this.port, 8000)
    await this.connect(options)
  }

  private connect(options: {
    workspaceRoot: string
    provider: string
    model: string
    apiKey: string
    mode: AgentMode
  }): Promise<void> {
    return new Promise((resolve, reject) => {
      const socket = new WebSocket(`ws://127.0.0.1:${this.port}`)
      this.socket = socket
      const timer = window.setTimeout(() => {
        reject(new Error('Timed out connecting to Cline sidecar'))
        socket.close()
      }, 8000)
      socket.addEventListener('open', () => {
        window.clearTimeout(timer)
        this.send({ type: 'hello', ...options })
        resolve()
      })
      socket.addEventListener('error', () => {
        window.clearTimeout(timer)
        reject(new Error('Failed to connect to Cline sidecar'))
      })
      socket.addEventListener('message', (event) => {
        try {
          const raw = typeof event.data === 'string' ? event.data : String(event.data)
          const parsed = JSON.parse(raw) as SidecarServerMessage
          this.emit(parsed)
        } catch {
          /* ignore malformed */
        }
      })
      socket.addEventListener('close', () => {
        this.socket = null
      })
    })
  }

  send(message: SidecarClientMessage) {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      throw new Error('Cline sidecar is not connected')
    }
    this.socket.send(JSON.stringify(message))
  }

  async dispose() {
    try {
      this.socket?.close()
    } catch {
      /* ignore */
    }
    this.socket = null
    if (this.handle) {
      await this.handle.kill()
      this.handle = null
    }
  }
}

async function waitForPort(port: number, timeoutMs: number): Promise<void> {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/health`)
      if (response.ok) return
    } catch {
      /* retry */
    }
    await new Promise((resolve) => setTimeout(resolve, 150))
  }
  // WebSocket-only sidecar may not expose HTTP health — allow connect attempt anyway.
}
