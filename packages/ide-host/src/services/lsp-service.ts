import type { EditorDocument, LspDiagnostic, Uri } from '@4d/ide-extension-api'
import type { LspClient } from '@4d/ide-protocol'

const GLOBAL_LSP_CLIENT_KEY = '__4dIdeLspClient'

function pathFromFileUri(uri: string): string {
  return uri.startsWith('file://') ? uri.slice('file://'.length) : uri
}

function publishDiagnostics(path: string, diagnostics: LspDiagnostic[]): void {
  window.dispatchEvent(
    new CustomEvent('ide-diagnostics', {
      detail: { path, messages: diagnostics.map((d) => d.message) },
    }),
  )
}

export function setGlobalLspClient(client: LspClient | null): void {
  if (typeof window === 'undefined') return
  const target = window as unknown as Record<string, unknown>
  if (client) target[GLOBAL_LSP_CLIENT_KEY] = client
  else delete target[GLOBAL_LSP_CLIENT_KEY]
}

export function getGlobalLspClient(): LspClient | null {
  if (typeof window === 'undefined') return null
  const client = (window as unknown as Record<string, unknown>)[GLOBAL_LSP_CLIENT_KEY]
  return (client as LspClient | undefined) ?? null
}

class LspService {
  private client: LspClient | null = null
  private semanticRefresh: (() => void) | null = null

  attach(client: LspClient): void {
    this.client = client
    setGlobalLspClient(client)
    this.semanticRefresh?.()
  }

  detach(): void {
    this.client = null
    setGlobalLspClient(null)
  }

  setSemanticRefresh(refresh: (() => void) | null): void {
    this.semanticRefresh = refresh
    if (refresh && this.getClient()) refresh()
  }

  getClient(): LspClient | null {
    return getGlobalLspClient() ?? this.client
  }

  isConnected(): boolean {
    return this.getClient() !== null
  }

  async syncOpenDocuments(documents: EditorDocument[]): Promise<void> {
    const client = this.getClient()
    if (!client) return
    for (const doc of documents) {
      if (doc.languageId !== '4d') continue
      await client.didOpen(doc.uri, doc.languageId, doc.content, doc.version)
    }
    this.semanticRefresh?.()
  }

  async didOpen(doc: EditorDocument): Promise<void> {
    const client = this.getClient()
    if (!client || doc.languageId !== '4d') return
    await client.didOpen(doc.uri, doc.languageId, doc.content, doc.version)
    await client.notifyActiveEditor(doc.uri)
    this.semanticRefresh?.()
  }

  async notifyActiveEditor(uri: Uri): Promise<void> {
    await this.getClient()?.notifyActiveEditor(uri)
  }

  async didChange(uri: Uri, content: string, version: number): Promise<void> {
    const client = this.getClient()
    if (!client) return
    await client.didChange(uri, version, content)
  }

  getDiagnostics(uri: Uri): LspDiagnostic[] {
    return this.getClient()?.getDiagnostics(uri) ?? []
  }

  async request(method: string, params?: unknown): Promise<unknown> {
    const client = this.getClient()
    if (!client) return null
    switch (method) {
      case 'textDocument/formatting': {
        const payload = params as { textDocument?: { uri?: string } }
        const path = payload.textDocument?.uri
        if (!path) return null
        return client.format({ scheme: 'file', path: pathFromFileUri(path) })
      }
      default:
        return null
    }
  }
}

export const lspService = new LspService()

export function createLspDiagnosticsHandler(): (uri: string, diagnostics: LspDiagnostic[]) => void {
  return (uri, diagnostics) => publishDiagnostics(pathFromFileUri(uri), diagnostics)
}
