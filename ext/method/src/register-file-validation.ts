import type { ExtensionContext, FileValidationIssue } from '@4d/ide-extension-api'

export function registerMethodFileValidation(ctx: ExtensionContext): void {
  ctx.fileValidation.registerProvider({
    pattern: '**/*.4dm',
    priority: 40,
    validate: async (request, host) => {
      if (!host.isLanguageConnected('4d')) {
        return { path: request.path, ok: true, issues: [] }
      }
      const absolute = ctx.project.resolveRelativePath(request.path)
      if (!absolute) {
        return { path: request.path, ok: true, issues: [] }
      }

      const restore = await host.syncForLanguageValidation(absolute, request.content, '4d')
      try {
        const diagnostics = host.getDiagnostics(absolute, '4d')
        const issues: FileValidationIssue[] = diagnostics.filter(
          (item) => item.severity === 'error' || item.severity === 'warning'
        )
        const hasErrors = issues.some((item) => item.severity === 'error')
        return { path: request.path, ok: !hasErrors, issues }
      } finally {
        await restore().catch(() => {})
      }
    },
  })
}
