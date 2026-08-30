import type { LspDiagnostic, LspStartOptions, Uri } from '@4d/ide-extension-api'
import { JsonRpcTransport, type TransportAdapter } from './json-rpc'
import { normalizeDocumentSymbols, type OutlineSymbol } from './lsp-document-symbols'

export type {
  LspDocumentSymbol,
  LspRange as LspSymbolRange,
  LspSymbolInformation,
  LspSymbolKindValue,
  OutlineSymbol,
} from './lsp-document-symbols'
export { LspSymbolKind, normalizeDocumentSymbols } from './lsp-document-symbols'

export interface SemanticTokensLegend {
  tokenTypes: string[]
  tokenModifiers: string[]
}

export interface LspClientOptions {
  transport: TransportAdapter
  rootUri: string
  onDiagnostics?: (uri: string, diagnostics: LspDiagnostic[]) => void
}

export class LspClient {
  private readonly rpc: JsonRpcTransport
  private readonly diagnostics = new Map<string, LspDiagnostic[]>()
  private semanticLegend: SemanticTokensLegend | null = null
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
      const mapped = payload.diagnostics.map((d) => ({
        message: d.message,
        severity: mapSeverity(d.severity),
        range: d.range,
      }))
      this.diagnostics.set(payload.uri, mapped)
      this.options.onDiagnostics?.(payload.uri, mapped)
    })
  }

  async initialize(options: LspStartOptions): Promise<void> {
    if (this.initialized) return
    const rootUri = this.options.rootUri
    const result = (await this.rpc.request('initialize', {
      processId: null,
      rootUri,
      rootPath: rootUri.startsWith('file://') ? rootUri.slice('file://'.length) : rootUri,
      workspaceFolders: [
        { uri: rootUri, name: options.projectFilePath.split('/').pop() ?? 'project' },
      ],
      initializationOptions: {
        dependencies: { enable: true },
        diagnostics: { enable: true },
      },
      capabilities: {
        workspace: {
          semanticTokens: { refreshSupport: true },
        },
        textDocument: {
          completion: { completionItem: { snippetSupport: true } },
          hover: {},
          definition: {},
          signatureHelp: {
            signatureInformation: { parameterInformation: { labelOffsetSupport: true } },
          },
          documentSymbol: {
            hierarchicalDocumentSymbolSupport: true,
          },
          publishDiagnostics: {},
          semanticTokens: {
            dynamicRegistration: true,
            formats: ['relative'],
            requests: { range: true, full: { delta: true } },
            tokenTypes: DEFAULT_4D_SEMANTIC_LEGEND.tokenTypes,
            tokenModifiers: DEFAULT_4D_SEMANTIC_LEGEND.tokenModifiers,
            augmentsSyntaxTokens: true,
          },
          formatting: {},
        },
      },
    })) as {
      capabilities?: {
        semanticTokensProvider?: {
          legend?: SemanticTokensLegend
        }
      }
    }
    this.semanticLegend =
      result.capabilities?.semanticTokensProvider?.legend ?? DEFAULT_4D_SEMANTIC_LEGEND
    await this.rpc.notify('initialized', {})
    this.initialized = true
  }

  /** Reconnect to a tool4d process that stayed alive across an IDE reload. */
  async attach(): Promise<void> {
    if (this.initialized) return
    this.semanticLegend = DEFAULT_4D_SEMANTIC_LEGEND
    this.initialized = true
  }

  async notifyActiveEditor(uri: Uri): Promise<void> {
    if (!this.initialized) return
    await this.rpc.notify('experimental/didChangeActiveTextEditor', {
      uri: toFileUri(uri.path),
    })
  }

  getSemanticLegend(): SemanticTokensLegend {
    return this.semanticLegend ?? DEFAULT_4D_SEMANTIC_LEGEND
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

  async semanticTokensFull(uri: Uri): Promise<{ data: number[] } | null> {
    try {
      const result = (await this.rpc.request('textDocument/semanticTokens/full', {
        textDocument: { uri: toFileUri(uri.path) },
      })) as { data?: number[] } | null
      if (!result?.data?.length) return null
      return { data: result.data }
    } catch {
      return null
    }
  }

  async format(uri: Uri): Promise<string | null> {
    try {
      const result = (await this.rpc.request('textDocument/formatting', {
        textDocument: { uri: toFileUri(uri.path) },
        options: { tabSize: 4, insertSpaces: true },
      })) as Array<{ newText: string }> | null
      if (!result?.length) return null
      return result.map((edit) => edit.newText).join('')
    } catch {
      return null
    }
  }

  async completion(
    uri: Uri,
    line: number,
    character: number,
    context?: { triggerKind?: number; triggerCharacter?: string }
  ): Promise<unknown> {
    const lspContext = mapCompletionContext(context)
    const params: Record<string, unknown> = {
      textDocument: { uri: toFileUri(uri.path) },
      position: { line, character },
    }
    if (lspContext) {
      params.context = lspContext
    }
    const result = await this.rpc.request('textDocument/completion', params)
    return result
  }

  async hover(uri: Uri, line: number, character: number, timeoutMs = 60_000): Promise<unknown> {
    return this.rpc.request(
      'textDocument/hover',
      {
        textDocument: { uri: toFileUri(uri.path) },
        position: { line, character },
      },
      timeoutMs
    )
  }

  async definition(
    uri: Uri,
    line: number,
    character: number,
    timeoutMs = 60_000
  ): Promise<unknown> {
    return this.rpc.request(
      'textDocument/definition',
      {
        textDocument: { uri: toFileUri(uri.path) },
        position: { line, character },
      },
      timeoutMs
    )
  }

  async signatureHelp(
    uri: Uri,
    line: number,
    character: number,
    timeoutMs = 60_000
  ): Promise<unknown> {
    return this.rpc.request(
      'textDocument/signatureHelp',
      {
        textDocument: { uri: toFileUri(uri.path) },
        position: { line, character },
      },
      timeoutMs
    )
  }

  async documentSymbols(uri: Uri, timeoutMs = 60_000): Promise<OutlineSymbol[]> {
    const result = await this.rpc.request(
      'textDocument/documentSymbol',
      {
        textDocument: { uri: toFileUri(uri.path) },
      },
      timeoutMs
    )
    return normalizeDocumentSymbols(result)
  }

  async executeWorkspaceCommand(command: string, args: unknown[] = []): Promise<unknown> {
    return this.rpc.request('workspace/executeCommand', { command, arguments: args })
  }

  /** tool4d custom command channel (matches VS Code 4D-Analyzer extension). */
  async sendCommand(command: string, uri: string, params?: unknown): Promise<unknown> {
    return this.rpc.request(command, { uri, params })
  }

  getDiagnostics(uri: Uri): LspDiagnostic[] {
    return this.diagnostics.get(toFileUri(uri.path)) ?? []
  }

  async shutdown(): Promise<void> {
    await this.rpc.request('shutdown')
    await this.rpc.notify('exit')
  }
}

const DEFAULT_4D_SEMANTIC_LEGEND: SemanticTokensLegend = {
  tokenTypes: [
    'method',
    'method.defaultLibrary',
    'method.plugin',
    'property',
    'function',
    'parameter',
    'variable.interprocess',
    'variable.process',
    'variable.local',
    'keyword',
    'table',
    'field',
    'comment',
    'type',
    'constant',
    'string',
    'error',
    'command',
  ],
  tokenModifiers: ['declaration', 'defaultLibrary', 'readonly'],
}

function toFileUri(path: string): string {
  if (path.startsWith('file://')) return path
  const normalized = path.replace(/\\/g, '/')
  const encoded = normalized
    .split('/')
    .map((segment, index) =>
      index === 0 && segment.includes(':') ? segment : encodeURIComponent(segment)
    )
    .join('/')
  return `file://${encoded.startsWith('/') ? '' : '/'}${encoded}`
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

function mapCompletionContext(context?: { triggerKind?: number; triggerCharacter?: string }) {
  if (context?.triggerKind == null) return undefined
  // Monaco CompletionTriggerKind is 0-based; LSP CompletionTriggerKind is 1-based.
  return {
    triggerKind: context.triggerKind + 1,
    triggerCharacter: context.triggerCharacter,
  }
}
