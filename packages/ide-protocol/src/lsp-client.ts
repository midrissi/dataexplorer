import type { LspDiagnostic, LspStartOptions, Uri } from '@4d/ide-extension-api'
import { JsonRpcTransport, type TransportAdapter } from './json-rpc'

export interface LspClientOptions {
  transport: TransportAdapter
  rootUri: string
}

export class LspClient {
  private readonly rpc: JsonRpcTransport
  private readonly diagnostics = new Map<string, LspDiagnostic[]>()
  private initialized = false

  constructor(private readonly options: LspClientOptions) {
    this.rpc = new JsonRpcTransport(options.transport)
    this.rpc.onNotification('textDocument/publishDiagnostics', (params) => {
      const payload = params as {
        uri: string
        diagnostics: Array<{
          message: string
          severity?: number
          range: LspDiagnostic['range']
        }>
      }
      this.diagnostics.set(
        payload.uri,
        payload.diagnostics.map((d) => ({
          message: d.message,
          severity: mapSeverity(d.severity),
          range: d.range,
        })),
      )
    })
  }

  async initialize(options: LspStartOptions): Promise<void> {
    if (this.initialized) return
    await this.rpc.request('initialize', {
      processId: null,
      rootUri: this.options.rootUri,
      capabilities: {
        textDocument: {
          completion: { completionItem: { snippetSupport: true } },
          hover: {},
          definition: {},
          publishDiagnostics: {},
        },
      },
    })
    await this.rpc.notify('initialized', {})
    this.initialized = true
    void options
  }

  async didOpen(uri: Uri, languageId: string, text: string, version: number): Promise<void> {
    await this.rpc.notify('textDocument/didOpen', {
      textDocument: {
        uri: toFileUri(uri.path),
        languageId,
        version,
        text,
      },
    })
  }

  async didChange(uri: Uri, version: number, text: string): Promise<void> {
    await this.rpc.notify('textDocument/didChange', {
      textDocument: { uri: toFileUri(uri.path), version },
      contentChanges: [{ text }],
    })
  }

  async completion(uri: Uri, line: number, character: number): Promise<unknown> {
    return this.rpc.request('textDocument/completion', {
      textDocument: { uri: toFileUri(uri.path) },
      position: { line, character },
    })
  }

  async hover(uri: Uri, line: number, character: number): Promise<unknown> {
    return this.rpc.request('textDocument/hover', {
      textDocument: { uri: toFileUri(uri.path) },
      position: { line, character },
    })
  }

  async definition(uri: Uri, line: number, character: number): Promise<unknown> {
    return this.rpc.request('textDocument/definition', {
      textDocument: { uri: toFileUri(uri.path) },
      position: { line, character },
    })
  }

  getDiagnostics(uri: Uri): LspDiagnostic[] {
    return this.diagnostics.get(toFileUri(uri.path)) ?? []
  }

  async shutdown(): Promise<void> {
    await this.rpc.request('shutdown')
    await this.rpc.notify('exit')
  }
}

function toFileUri(path: string): string {
  if (path.startsWith('file://')) return path
  return `file://${path.startsWith('/') ? '' : '/'}${path}`
}

function mapSeverity(severity?: number): LspDiagnostic['severity'] {
  switch (severity) {
    case 1:
      return 'error'
    case 2:
      return 'warning'
    case 3:
      return 'info'
    case 4:
      return 'hint'
    default:
      return 'error'
  }
}
