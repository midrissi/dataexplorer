import type { EditorDocument, LspDiagnostic, Uri } from '@4d/ide-extension-api'
import type { LspClient } from '@4d/ide-protocol'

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

class LspService {
  private client: LspClient | null = null
  private semanticRefresh: (() => void) | null = null

  attach(client: LspClient): void {
    this.client = client
    this.semanticRefresh?.()
  }

  detach(): void {
    this.client = null
  }

  setSemanticRefresh(refresh: (() => void) | null): void {
    this.semanticRefresh = refresh
    if (refresh && this.client) refresh()
  }

  getClient(): LspClient | null {
    return this.client
  }

  isConnected(): boolean {
    return this.client !== null
  }

  async syncOpenDocuments(documents: EditorDocument[]): Promise<void> {
    const client = this.client
    if (!client) return
    for (const doc of documents) {
      if (doc.languageId !== '4d') continue
      await client.didOpen(doc.uri, doc.languageId, doc.content, doc.version)
    }
    this.semanticRefresh?.()
  }

  async didOpen(doc: EditorDocument): Promise<void> {
    const client = this.client
    if (!client || doc.languageId !== '4d') return
    await client.didOpen(doc.uri, doc.languageId, doc.content, doc.version)
    await client.notifyActiveEditor(doc.uri)
    this.semanticRefresh?.()
  }

  async notifyActiveEditor(uri: Uri): Promise<void> {
    await this.client?.notifyActiveEditor(uri)
  }

  async didChange(uri: Uri, content: string, version: number): Promise<void> {
    const client = this.client
    if (!client) return
    await client.didChange(uri, version, content)
  }

  getDiagnostics(uri: Uri): LspDiagnostic[] {
    return this.client?.getDiagnostics(uri) ?? []
  }

  async request(method: string, params?: unknown): Promise<unknown> {
    const client = this.client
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
