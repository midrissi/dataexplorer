import type { DebugLaunchConfig } from '@4d/ide-extension-api'
import { JsonRpcTransport, type TransportAdapter } from './json-rpc'

export class DapClient {
  private readonly rpc: JsonRpcTransport
  private seq = 1

  constructor(transport: TransportAdapter) {
    this.rpc = new JsonRpcTransport(transport)
  }

  async initialize(config: DebugLaunchConfig): Promise<unknown> {
    return this.rpc.request('initialize', {
      clientID: '4d-ide',
      clientName: '4D Code',
      adapterID: '4d',
      pathFormat: 'path',
      linesStartAt1: true,
      columnsStartAt1: true,
      supportsVariableType: true,
      supportsRunInTerminalRequest: false,
      config,
    })
  }

  async launch(config: DebugLaunchConfig): Promise<unknown> {
    return this.send('launch', config)
  }

  async attach(config: DebugLaunchConfig): Promise<unknown> {
    return this.send('attach', config)
  }

  async setBreakpoints(
    source: { path: string },
    breakpoints: Array<{ line: number }>
  ): Promise<unknown> {
    return this.send('setBreakpoints', { source, breakpoints })
  }

  async continue(threadId = 1): Promise<unknown> {
    return this.send('continue', { threadId })
  }

  async next(threadId = 1): Promise<unknown> {
    return this.send('next', { threadId })
  }

  async stepIn(threadId = 1): Promise<unknown> {
    return this.send('stepIn', { threadId })
  }

  async stepOut(threadId = 1): Promise<unknown> {
    return this.send('stepOut', { threadId })
  }

  async stackTrace(threadId = 1): Promise<unknown> {
    return this.send('stackTrace', { threadId })
  }

  async scopes(frameId: number): Promise<unknown> {
    return this.send('scopes', { frameId })
  }

  async variables(variablesReference: number): Promise<unknown> {
    return this.send('variables', { variablesReference })
  }

  onEvent(handler: (event: unknown) => void): () => void {
    return this.rpc.onNotification('event', handler)
  }

  private async send(command: string, arguments_?: unknown): Promise<unknown> {
    return this.rpc.request('request', {
      seq: this.seq++,
      type: 'request',
      command,
      arguments: arguments_,
    })
  }
}
