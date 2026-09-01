import type { ExtensionContext } from '@4d/ide-extension-api'
import { parseHttpHandlers } from './http-handlers/document'
import { parseRolesJson } from './roles/document'

export function registerCoreFileValidation(ctx: ExtensionContext): void {
  ctx.fileValidation.registerProvider({
    pattern: '**/roles.json',
    priority: 60,
    validate: (request) => {
      const parsed = parseRolesJson(request.content)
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

  ctx.fileValidation.registerProvider({
    pattern: '**/HTTPHandlers.json',
    priority: 60,
    validate: (request) => {
      const parsed = parseHttpHandlers(request.content)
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
