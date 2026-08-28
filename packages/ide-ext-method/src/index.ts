import type { ExtensionContext, ExtensionManifest } from '@4d/ide-extension-api'
import { MethodEditorPane } from './method-editor-pane'
import { DebugPanel } from './debug-panel'
import { registerFourDLanguage } from './monaco-4d-language'

export const contributes: ExtensionManifest = {
  id: '4d.method',
  displayName: '4D Method Editor',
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
  },
}

let monacoRegistered = false

export async function activate(ctx: ExtensionContext): Promise<void> {
  ctx.window.registerEditorProvider('4d.method', MethodEditorPane)
  ctx.window.registerViewProvider('panel', '4d.debug', DebugPanel)

  ctx.commands.registerCommand('4d.method.format', async () => {
    const doc = ctx.documents.getActiveDocument()
    if (!doc) return
    await ctx.lsp.sendRequest('', 'textDocument/formatting', {
      textDocument: { uri: doc.uri.path },
    })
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

  ctx.documents.onDidChange(async (event) => {
    if (event.uri.path.endsWith('.4dm')) {
      await ctx.lsp.sendNotification('', 'textDocument/didChange', {
        textDocument: { uri: event.uri.path, version: 1 },
        contentChanges: [{ text: event.content }],
      })
    }
  })

  if (!monacoRegistered && typeof window !== 'undefined') {
    const monaco = await import('monaco-editor')
    registerFourDLanguage(monaco)
    monacoRegistered = true
  }
}

export function deactivate(): void {}
