import type { ExtensionContext } from '@4d/ide-extension-api'
import { AiChatView } from './ai-chat-view'

export { contributes } from './manifest'

export async function activate(ctx: ExtensionContext): Promise<void> {
  const { ConfigurationForm } = await import('@4d/ide-host')
  ctx.settings.registerSection('4d.ai', ({ extensionId }) => (
    <ConfigurationForm extensionId={extensionId} title="settings.section.4d.ai" />
  ))

  ctx.window.registerViewProvider('sidebar', '4d.ai', AiChatView)

  ctx.ai.registerTool({
    name: 'project.read',
    description: 'Read a project file by path',
    parameters: { type: 'object', properties: { path: { type: 'string' } } },
    execute: async (args) => {
      const path = String(args.path ?? '')
      return ctx.fs.readTextFile(path)
    },
  })

  ctx.ai.registerTool({
    name: 'project.list',
    description: 'List project tree',
    parameters: { type: 'object', properties: {} },
    execute: async () => ctx.project.getTree(),
  })

  ctx.ai.registerTool({
    name: 'lsp.diagnostics',
    description: 'Get LSP diagnostics for active document',
    parameters: { type: 'object', properties: {} },
    execute: async () => {
      const doc = ctx.documents.getActiveDocument()
      if (!doc) return []
      return ctx.lsp.getDiagnostics(doc.uri, doc.languageId)
    },
  })

  ctx.ai.registerTool({
    name: 'catalog.summary',
    description: 'Summarize database structure',
    parameters: { type: 'object', properties: {} },
    execute: async () => ctx.ai.getCatalogSummary(),
  })

  ctx.commands.registerCommand('4d.ai.generate', async () => {
    const doc = ctx.documents.getActiveDocument()
    if (!doc) return
    const summary = await ctx.ai.getCatalogSummary()
    const response = await ctx.ai.chat([
      {
        role: 'user',
        content: `Suggest improvements for ${doc.uri.path}. Catalog: ${JSON.stringify(summary)}`,
      },
    ])
    ctx.window.showInformationMessage(response.slice(0, 120))
  })

  ctx.commands.registerCommand('4d.ai.applyPatch', async (patch: unknown) => {
    const doc = ctx.documents.getActiveDocument()
    if (!doc || typeof patch !== 'string') return
    const result = await ctx.ai.applyPatch({ uri: doc.uri, patch, preview: true })
    if (!result.ok) {
      ctx.window.showErrorMessage(result.error ?? 'Patch failed')
    }
  })
}

export function deactivate(): void {}
