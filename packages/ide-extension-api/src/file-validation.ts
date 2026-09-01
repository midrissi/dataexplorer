/** One diagnostic-style issue from validating generated file content. */
export type FileValidationIssue = {
  message: string
  severity?: 'error' | 'warning' | 'info'
  line?: number
  column?: number
}

export type FileValidationRequest = {
  /** Project-relative path (forward slashes). */
  path: string
  /** Proposed content for a write / edit approval. */
  content: string
}

export type FileValidationResult = {
  path: string
  ok: boolean
  issues: FileValidationIssue[]
}

/** Host helpers passed to custom validators (LSP sync, diagnostics, …). */
export type FileValidationHostContext = {
  /** Sync proposed content to the language server and return a restore callback. */
  syncForLanguageValidation: (
    absolutePath: string,
    content: string,
    languageId: string
  ) => Promise<() => Promise<void>>
  getDiagnostics: (absolutePath: string, languageId: string) => FileValidationIssue[]
  isLanguageConnected: (languageId: string) => boolean
}

export type FileValidationProvider = {
  /** Glob matched against project-relative paths (e.g. .4dnotes files). */
  pattern: string
  /** Higher runs first when multiple providers match. @default 0 */
  priority?: number
  validate(
    request: FileValidationRequest,
    host: FileValidationHostContext
  ): Promise<FileValidationResult> | FileValidationResult
}

export interface FileValidationService {
  /** Register a runtime validator (typically from `activate`). */
  registerProvider(provider: FileValidationProvider): import('./disposable').Disposable
  /** Validate one or more proposed files using contributed providers. */
  validateFiles(requests: FileValidationRequest[]): Promise<FileValidationResult[]>
}
