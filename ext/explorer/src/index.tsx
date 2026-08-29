import type { ExtensionContext } from '@4d/ide-extension-api'
import { createUri } from '@4d/ide-extension-api'
import { useWorkbenchStore } from '@4d/ide-host'
import { registerExplorerCommands } from './explorer-commands'
import { ExplorerView } from './explorer-view'
import { MarkdownEditorPane } from './markdown-editor-pane'
import { CsvEditorPane, ImageEditorPane, PdfEditorPane } from './media-editor-panes'

export { contributes } from './manifest'

export async function activate(ctx: ExtensionContext): Promise<void> {
  const { ConfigurationForm } = await import('@4d/ide-host')
  ctx.settings.registerSection('4d.explorer', ({ extensionId }) => (
    <ConfigurationForm extensionId={extensionId} title="settings.section.4d.explorer" />
  ))

  ctx.window.registerViewProvider('sidebar', '4d.explorer', ExplorerView)
  ctx.window.registerEditorProvider('4d.explorer.image', ImageEditorPane)
  ctx.window.registerEditorProvider('4d.explorer.pdf', PdfEditorPane)
  ctx.window.registerEditorProvider('4d.explorer.csv', CsvEditorPane)
  ctx.window.registerEditorProvider('4d.explorer.markdown', MarkdownEditorPane)

  ctx.commands.registerCommand('4d.explorer.refresh', () => ctx.project.refresh())
  ctx.commands.registerCommand('4d.explorer.openFile', async (path: unknown, options?: unknown) => {
    if (typeof path !== 'string') return
    const openOptions =
      options && typeof options === 'object'
        ? (options as {
            groupId?: string
            languageId?: string
            editorId?: string
            preview?: boolean
          })
        : undefined
    await ctx.window.openEditor(createUri(path), openOptions)
  })
  ctx.commands.registerCommand('4d.explorer.reveal', (path: unknown) => {
    if (typeof path !== 'string') return
    useWorkbenchStore.getState().revealInExplorer(path)
  })
  ctx.commands.registerCommand('4d.explorer.revealInOs', async (path: unknown) => {
    if (typeof path !== 'string') return
    try {
      await ctx.env.revealInFileManager(path)
    } catch (error) {
      ctx.window.showErrorMessage(
        error instanceof Error ? error.message : 'Could not reveal in file manager'
      )
    }
  })

  registerExplorerCommands(ctx)

  ctx.workspace.onDidOpenProject(() => {
    void ctx.project.refresh()
  })

  ctx.subscriptions.push(
    ctx.configuration.onDidChangeConfiguration((event) => {
      if (event.key === '4d.explorer.excludeGlobs') {
        void ctx.project.refresh()
      }
    })
  )
}

export function deactivate(): void {}
