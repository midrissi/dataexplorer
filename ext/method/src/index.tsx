import type { ExtensionContext, ExtensionManifest } from '@4d/ide-extension-api'
import type { LspClient } from '@4d/ide-protocol'
import readme from '../README.md?raw'
import { DebugPanel } from './debug-panel'
import { MethodEditorPane } from './method-editor-pane'
import { registerFourDLspProviders } from './monaco-lsp-4d'

export const contributes: ExtensionManifest = {
  id: '4d.method',
  displayName: '4D Method Editor',
  description: 'Monaco editor for .4dm methods with LSP integration.',
  version: '0.1.0',
  publisher: '4D',
  icon: 'code-2',
  readme,
  contributes: {
    editors: [
      {
        id: '4d.method',
        label: '4D Method',
        languages: ['4d'],
        filenamePatterns: ['**/*.4dm'],
        priority: 10,
      },
    ],
    languages: [{ id: '4d', extensions: ['.4dm'], aliases: ['4D', '4dm'] }],
    commands: [
      { id: '4d.method.format', title: 'Format Document', category: '4D' },
      { id: '4d.debug.start', title: 'Start Debugging', category: 'Debug' },
      { id: '4d.debug.stop', title: 'Stop Debugging', category: 'Debug' },
    ],
    views: {
      panel: [{ id: '4d.debug', title: 'Debug' }],
    },
    debug: [{ type: '4d', label: '4D Debugger' }],
    settings: [{ id: '4d.method', title: 'Method Editor', order: 20 }],
    configuration: {
      properties: {
        formatOnSave: {
          type: 'boolean',
          default: false,
          description: 'Format .4dm files automatically on save',
        },
        minimap: {
          type: 'boolean',
          default: true,
          description: 'Show the editor minimap',
        },
        wordWrap: {
          type: 'boolean',
          default: false,
          description: 'Wrap long lines in the method editor',
        },
      },
    },
  },
}

let monacoBridge: { dispose: () => void; refresh: () => void } | null = null

export async function activate(ctx: ExtensionContext): Promise<void> {
  const { ConfigurationForm } = await import('@4d/ide-host')
  ctx.settings.registerSection('4d.method', ({ extensionId }) => (
    <ConfigurationForm extensionId={extensionId} title="Method Editor" />
  ))

  ctx.window.registerEditorProvider('4d.method', MethodEditorPane)
  ctx.window.registerViewProvider('panel', '4d.debug', DebugPanel)

  if (typeof window !== 'undefined') {
    const monaco = await import('monaco-editor')
    const getClient = () => ctx.lsp.getClientForLanguage('4d') as LspClient | null
    monacoBridge?.dispose()
    monacoBridge = registerFourDLspProviders(monaco, getClient)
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
