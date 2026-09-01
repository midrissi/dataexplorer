import type { ExtensionContext } from '@4d/ide-extension-api'
import { parseNotesDocument } from './notes-document'

export function registerDaylaneFileValidation(ctx: ExtensionContext): void {
  ctx.fileValidation.registerProvider({
    pattern: '**/*.4dnotes',
    priority: 50,
    validate: (request) => {
      const parsed = parseNotesDocument(request.content)
      if (parsed.ok) {
        return { path: request.path, ok: true, issues: [] }
      }
      return {
        path: request.path,
        ok: false,
        issues: [{ message: parsed.error, severity: 'error' }],
      }
    },
  })
}
