import type { ExtensionContext, ExtensionManifest } from '@4d/ide-extension-api'
import { createUri } from '@4d/ide-extension-api'
import { ExplorerView } from './explorer-view'
import { FOURD_PROJECT_FILE_ICONS } from './fourd-file-icons'

export const contributes: ExtensionManifest = {
  id: '4d.explorer',
  displayName: 'Project Explorer',
  contributes: {
    views: {
      sidebar: [{ id: '4d.explorer', title: 'Explorer', icon: 'folder' }],
    },
    commands: [
      { id: '4d.explorer.refresh', title: 'Refresh Explorer', category: 'Explorer' },
      { id: '4d.explorer.openFile', title: 'Open File', category: 'Explorer' },
    ],
    settings: [{ id: '4d.explorer', title: 'Explorer', order: 10 }],
    fileIcons: FOURD_PROJECT_FILE_ICONS,
    configuration: {
      properties: {
        autoReveal: {
          type: 'boolean',
          default: true,
          description: 'Reveal the active file in the project tree',
        },
        sortFoldersFirst: {
          type: 'boolean',
          default: true,
          description: 'Sort folders before files in the tree',
        },
      },
    },
  },
}

export async function activate(ctx: ExtensionContext): Promise<void> {
  const { ConfigurationForm } = await import('@4d/ide-host')
  ctx.settings.registerSection('4d.explorer', ({ extensionId }) => (
    <ConfigurationForm extensionId={extensionId} title="Explorer" />
  ))

  ctx.window.registerViewProvider('sidebar', '4d.explorer', ExplorerView)

  ctx.commands.registerCommand('4d.explorer.refresh', () => ctx.project.refresh())
  ctx.commands.registerCommand('4d.explorer.openFile', async (path: unknown) => {
    if (typeof path !== 'string') return
    await ctx.window.openEditor(createUri(path))
  })

  ctx.workspace.onDidOpenProject(() => {
    void ctx.project.refresh()
  })
}

export function deactivate(): void {}
