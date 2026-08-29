import type { ExtensionContext, ExtensionManifest } from '@4d/ide-extension-api'
import readme from '../README.md?raw'
import { AiChatView } from './ai-chat-view'

export const contributes: ExtensionManifest = {
  id: '4d.ai',
  displayName: 'AI Assistant',
  description: 'Sidebar chat for code generation and patch suggestions.',
  version: '0.1.0',
  publisher: '4D',
  icon: 'sparkles',
  readme,
  contributes: {
    views: {
      sidebar: [{ id: '4d.ai', title: 'AI', icon: 'sparkles' }],
    },
    commands: [
      { id: '4d.ai.generate', title: 'Generate Code', category: 'AI' },
      { id: '4d.ai.applyPatch', title: 'Apply AI Patch', category: 'AI' },
    ],
    settings: [{ id: '4d.ai', title: 'AI Assistant', order: 40 }],
    configuration: {
      properties: {
        enabled: {
          type: 'boolean',
          default: true,
          description: 'Enable the AI assistant sidebar',
        },
        includeCatalogContext: {
          type: 'boolean',
          default: true,
          description: 'Include catalog summary in AI prompts by default',
        },
      },
    },
  },
}

export async function activate(ctx: ExtensionContext): Promise<void> {
  const { ConfigurationForm } = await import('@4d/ide-host')
  ctx.settings.registerSection('4d.ai', ({ extensionId }) => (
    <ConfigurationForm extensionId={extensionId} title="AI Assistant" />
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
