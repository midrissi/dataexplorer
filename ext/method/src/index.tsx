import type { ExtensionContext } from '@4d/ide-extension-api'
import type { LspClient } from '@4d/ide-protocol'
import { DebugPanel } from './debug-panel'
import { MethodEditorPane } from './method-editor-pane'
import { registerFourDLspProviders } from './monaco-lsp-4d'
import { registerMethodAiPack } from './register-ai-pack'
import { registerMethodFileValidation } from './register-file-validation'

export { contributes } from './manifest'

let monacoBridge: { dispose: () => void; refresh: () => void } | null = null

export async function activate(ctx: ExtensionContext): Promise<void> {
  registerMethodAiPack(ctx)
  registerMethodFileValidation(ctx)
  const { ConfigurationForm } = await import('@4d/ide-host')
  ctx.settings.registerSection('4d.method', ({ extensionId }) => (
    <ConfigurationForm extensionId={extensionId} title="settings.section.4d.method" />
  ))

  ctx.window.registerEditorProvider('4d.method', MethodEditorPane)
  ctx.window.registerViewProvider('panel', '4d.debug', DebugPanel)

  if (typeof window !== 'undefined') {
    const monaco = await import('monaco-editor')
    const getClient = () => ctx.lsp.getClientForLanguage('4d') as LspClient | null
    monacoBridge?.dispose()
    monacoBridge = registerFourDLspProviders(monaco, getClient, {
      openExternalUrl: (url) => ctx.env.openExternalUrl(url),
    })
    ctx.lsp.setSemanticTokensRefresh('4d', monacoBridge.refresh)
  }

  ctx.commands.registerCommand('4d.method.format', async () => {
    const doc = ctx.documents.getActiveDocument()
    if (!doc) return
    const formatted = (await ctx.lsp.sendRequest('4d', 'textDocument/formatting', {
      textDocument: { uri: doc.uri.path },
    })) as string | null
    if (formatted) await ctx.documents.applyEdit(doc.uri, formatted)
  })

  ctx.commands.registerCommand('4d.debug.start', async () => {
    const project = ctx.project.getInfo()
    const doc = ctx.documents.getActiveDocument()
    if (!project || !doc) return
    const session = await ctx.debug.start({
      type: '4d',
      request: 'attach',
      name: 'Attach',
      project: project.projectFilePath,
      program: doc.uri.path,
      port: 19815,
    })
    ctx.window.setStatusBarItem('4d.debug', `Debug ${session.sessionId}`)
    ctx.window.showPanel('4d.debug')
  })

  ctx.commands.registerCommand('4d.debug.stop', async () => {
    ctx.window.setStatusBarItem('4d.debug', '')
  })
}

export function deactivate(): void {
  monacoBridge?.dispose()
  monacoBridge = null
}
