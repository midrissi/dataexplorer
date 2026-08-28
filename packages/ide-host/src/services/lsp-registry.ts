import type {
  EditorDocument,
  LspDiagnostic,
  LspLanguageProvider,
  LspProjectActivationContext,
  ProjectInfo,
  Uri,
} from '@4d/ide-extension-api'
import { toDisposable } from '@4d/ide-extension-api'

export class LspRegistry {
  private readonly providers = new Map<string, LspLanguageProvider>()
  private readonly semanticRefresh = new Map<string, () => void>()

  registerProvider(provider: LspLanguageProvider) {
    this.providers.set(provider.id, provider)
    return toDisposable(() => {
      this.providers.delete(provider.id)
      for (const languageId of provider.languageIds) {
        this.semanticRefresh.delete(languageId)
      }
    })
  }

  private providerForLanguage(languageId: string): LspLanguageProvider | undefined {
    for (const provider of this.providers.values()) {
      if (provider.languageIds.includes(languageId)) return provider
    }
    return undefined
  }

  isConnected(languageId: string): boolean {
    return this.providerForLanguage(languageId)?.isConnected() ?? false
  }

  async notifyProjectOpened(context: LspProjectActivationContext): Promise<void> {
    for (const provider of this.providers.values()) {
      await provider.activateProject(context)
    }
  }

  async notifyProjectClosed(): Promise<void> {
    for (const provider of this.providers.values()) {
      await provider.deactivateProject()
    }
  }

  async didOpen(document: EditorDocument): Promise<void> {
    const provider = this.providerForLanguage(document.languageId)
    await provider?.onDocumentOpened?.(document)
  }

  async didChange(document: EditorDocument): Promise<void> {
    const provider = this.providerForLanguage(document.languageId)
    await provider?.onDocumentChanged?.(document)
  }

  async notifyActiveEditor(document: EditorDocument): Promise<void> {
    const provider = this.providerForLanguage(document.languageId)
    await provider?.onActiveDocumentChanged?.(document)
  }

  getClientForLanguage(languageId: string): unknown | null {
    return this.providerForLanguage(languageId)?.getClient(languageId) ?? null
  }

  getDiagnostics(uri: Uri, languageId: string): LspDiagnostic[] {
    return this.providerForLanguage(languageId)?.getDiagnostics(uri) ?? []
  }

  async sendRequest(languageId: string, method: string, params?: unknown): Promise<unknown> {
    const provider = this.providerForLanguage(languageId)
    if (!provider) return null
    return provider.sendRequest(method, params)
  }

  setSemanticTokensRefresh(languageId: string, refresh: (() => void) | null): void {
    if (refresh) this.semanticRefresh.set(languageId, refresh)
    else this.semanticRefresh.delete(languageId)
    const provider = this.providerForLanguage(languageId)
    provider?.setSemanticTokensRefresh?.(refresh)
  }
}

export function createLspRegistry(): LspRegistry {
  return new LspRegistry()
}

export function buildProjectActivationContext(
  project: ProjectInfo,
  openDocuments: readonly EditorDocument[],
  activeDocument?: EditorDocument,
): LspProjectActivationContext {
  return { project, openDocuments, activeDocument }
}
