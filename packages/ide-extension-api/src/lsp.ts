import type {
  EditorDocument,
  LspDiagnostic,
  LspSession,
  LspSessionInfo,
  LspStartOptions,
  ProjectInfo,
} from './context'
import type { Disposable } from './disposable'
import type { Uri } from './uri'

/** Context passed when a language server starts for a project. */
export interface LspProjectActivationContext {
  project: ProjectInfo
  openDocuments: readonly EditorDocument[]
  activeDocument?: EditorDocument
}

/**
 * Language-server extension hook. Register via {@link LspService.registerProvider}.
 * Multiple providers may coexist (one per language or server).
 */
export interface LspLanguageProvider {
  readonly id: string
  readonly languageIds: readonly string[]
  /** Start or reconnect the server for the opened project. */
  activateProject(context: LspProjectActivationContext): Promise<void>
  /** Tear down the server when the project closes. */
  deactivateProject(): Promise<void>
  /** Whether this provider currently has an active session. */
  isConnected(): boolean
  onDocumentOpened?(document: EditorDocument): Promise<void>
  onDocumentChanged?(document: EditorDocument): Promise<void>
  onActiveDocumentChanged?(document: EditorDocument): Promise<void>
  getClient(languageId: string): unknown | null
  getDiagnostics(uri: Uri): LspDiagnostic[]
  sendRequest(method: string, params?: unknown): Promise<unknown>
  setSemanticTokensRefresh?(refresh: (() => void) | null): void
}

export interface LspService {
  /** Register a language-server provider (typically from an extension's activate). */
  registerProvider(provider: LspLanguageProvider): Disposable
  getClientForLanguage(languageId: string): unknown | null
  getDiagnostics(uri: Uri, languageId: string): LspDiagnostic[]
  sendRequest(languageId: string, method: string, params?: unknown): Promise<unknown>
  setSemanticTokensRefresh(languageId: string, refresh: (() => void) | null): void
  /** Low-level bridge used by language-server extensions to spawn native sessions. */
  start(options: LspStartOptions): Promise<LspSession>
  stop(sessionId: string): Promise<void>
  listSessions(): Promise<LspSessionInfo[]>
  stopAll(): Promise<void>
  send(sessionId: string, message: string): Promise<void>
  subscribe(sessionId: string, handler: (message: string) => void): Disposable
}

export interface LanguageServerContribution {
  id: string
  languages: string[]
  label?: string
}
