import type {
  EditorDocument,
  FileValidationHostContext,
  FileValidationIssue,
  FileValidationProvider,
  FileValidationRequest,
  FileValidationResult,
  LspDiagnostic,
} from '@4d/ide-extension-api'
import { createUri, toDisposable } from '@4d/ide-extension-api'
import type { DocumentManager } from '@4d/ide-project'
import { matchGlob } from '../lib/match-glob'
import type { LspRegistry } from './lsp-registry'

type RegisteredProvider = FileValidationProvider & { extensionId: string }

const VALIDATION_DIAGNOSTICS_POLL_MS = 100
const VALIDATION_DIAGNOSTICS_MIN_POLLS = 12
const VALIDATION_DIAGNOSTICS_MAX_POLLS = 40

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function mapDiagnostic(diagnostic: LspDiagnostic): FileValidationIssue {
  const severity =
    diagnostic.severity === 'hint'
      ? 'info'
      : diagnostic.severity === 'error' ||
          diagnostic.severity === 'warning' ||
          diagnostic.severity === 'info'
        ? diagnostic.severity
        : 'error'
  return {
    message: diagnostic.message,
    severity,
    line: diagnostic.range.start.line + 1,
    column: diagnostic.range.start.character + 1,
  }
}

function hasBlockingIssues(issues: FileValidationIssue[]): boolean {
  return issues.some((issue) => issue.severity !== 'warning' && issue.severity !== 'info')
}

export class FileValidationRegistry {
  private readonly providers: RegisteredProvider[] = []
  private lspRegistry: LspRegistry | null = null
  private documentManager: DocumentManager | null = null

  bindServices(lspRegistry: LspRegistry, documentManager: DocumentManager): void {
    this.lspRegistry = lspRegistry
    this.documentManager = documentManager
  }

  register(extensionId: string, provider: FileValidationProvider) {
    const entry: RegisteredProvider = { ...provider, extensionId }
    this.providers.push(entry)
    this.providers.sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0))
    return toDisposable(() => {
      const index = this.providers.indexOf(entry)
      if (index >= 0) this.providers.splice(index, 1)
    })
  }

  private matchingProviders(path: string): RegisteredProvider[] {
    const normalized = path.replace(/\\/g, '/')
    return this.providers.filter((provider) => matchGlob(provider.pattern, normalized))
  }

  private createHostContext(): FileValidationHostContext {
    const lspRegistry = this.lspRegistry
    const documentManager = this.documentManager
    if (!lspRegistry || !documentManager) {
      throw new Error('File validation services are not ready')
    }

    return {
      isLanguageConnected: (languageId) => lspRegistry.isConnected(languageId),
      getDiagnostics: (absolutePath, languageId) =>
        lspRegistry.getDiagnostics(createUri(absolutePath), languageId).map(mapDiagnostic),
      syncForLanguageValidation: async (absolutePath, content, languageId) => {
        const uri = createUri(absolutePath)
        const prior = documentManager.get(uri)
        const snapshot = prior
          ? {
              content: prior.content,
              version: prior.version,
              languageId: prior.languageId,
              isDirty: prior.isDirty,
              virtual: prior.virtual,
            }
          : null

        let doc: EditorDocument
        if (prior) {
          prior.content = content
          prior.version += 1
          doc = prior
        } else {
          doc = await documentManager.open(uri, { languageId, content })
        }

        if (prior) await lspRegistry.didChange(doc)
        else await lspRegistry.didOpen(doc)

        for (let attempt = 0; attempt < VALIDATION_DIAGNOSTICS_MAX_POLLS; attempt += 1) {
          const issues = lspRegistry.getDiagnostics(uri, languageId)
          const waited = attempt + 1
          if (issues.length > 0 && waited >= 3) break
          if (issues.length === 0 && waited >= VALIDATION_DIAGNOSTICS_MIN_POLLS) break
          await sleep(VALIDATION_DIAGNOSTICS_POLL_MS)
        }

        return async () => {
          if (!snapshot) {
            documentManager.closeMatchingPath(absolutePath)
            return
          }
          const current = documentManager.get(uri)
          if (!current) return
          current.content = snapshot.content
          current.version = snapshot.version + 1
          current.isDirty = snapshot.isDirty
          if (snapshot.virtual) current.virtual = true
          else delete current.virtual
          current.languageId = snapshot.languageId
          await lspRegistry.didChange(current)
        }
      },
    }
  }

  async validateFiles(requests: FileValidationRequest[]): Promise<FileValidationResult[]> {
    if (requests.length === 0) return []
    const host = this.createHostContext()
    const results: FileValidationResult[] = []

    for (const request of requests) {
      const normalizedPath = request.path.replace(/\\/g, '/')
      const providers = this.matchingProviders(normalizedPath)
      if (providers.length === 0) {
        results.push({ path: normalizedPath, ok: true, issues: [] })
        continue
      }

      const issues: FileValidationIssue[] = []
      let ok = true
      for (const provider of providers) {
        const result = await provider.validate(request, host)
        issues.push(...result.issues)
        if (!result.ok) {
          ok = false
          if (hasBlockingIssues(result.issues)) break
        }
      }

      results.push({
        path: normalizedPath,
        ok: ok && !hasBlockingIssues(issues),
        issues,
      })
    }

    return results
  }
}

export const fileValidationRegistry = new FileValidationRegistry()
