import type { ExtensionContext, ExtensionManifest } from '@4d/ide-extension-api'
import { createUri } from '@4d/ide-extension-api'
import { useWorkbenchStore } from '@4d/ide-host'
import readme from '../README.md?raw'
import { ExplorerView } from './explorer-view'
import { FOURD_PROJECT_FILE_ICONS } from './fourd-file-icons'

export const contributes: ExtensionManifest = {
  id: '4d.explorer',
  displayName: 'Project Explorer',
  description: 'Browse and open files in the active 4D project.',
  version: '0.1.0',
  publisher: '4D',
  icon: 'folder-tree',
  readme,
  contributes: {
    views: {
      sidebar: [{ id: '4d.explorer', title: 'Explorer', icon: 'folder' }],
    },
    commands: [
      { id: '4d.explorer.refresh', title: 'Refresh Explorer', category: 'Explorer' },
      { id: '4d.explorer.openFile', title: 'Open File', category: 'Explorer' },
      { id: '4d.explorer.reveal', title: 'Reveal in Explorer', category: 'Explorer' },
    ],
    settings: [{ id: '4d.explorer', title: 'Explorer', order: 10 }],
    fileIcons: FOURD_PROJECT_FILE_ICONS,
    configuration: {
      properties: {
        excludeGlobs: {
          type: 'array',
          default: ['**/.git/**', '**/node_modules/**', '**/DerivedData/**', '**/.DS_Store'],
          description:
            'Glob patterns for files and folders hidden in the project tree (one pattern per line). Examples: **/.git/**, **/node_modules/**, DerivedData/**',
          order: 0,
        },
        autoReveal: {
          type: 'boolean',
          default: true,
          description: 'Reveal the active file in the project tree',
          order: 10,
        },
        sortFoldersFirst: {
          type: 'boolean',
          default: true,
          description: 'Sort folders before files in the tree',
          order: 20,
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
  ctx.commands.registerCommand('4d.explorer.openFile', async (path: unknown, options?: unknown) => {
    if (typeof path !== 'string') return
    const openOptions =
      options && typeof options === 'object'
        ? (options as { groupId?: string; languageId?: string; editorId?: string })
        : undefined
    await ctx.window.openEditor(createUri(path), openOptions)
  })
  ctx.commands.registerCommand('4d.explorer.reveal', (path: unknown) => {
    if (typeof path !== 'string') return
    useWorkbenchStore.getState().revealInExplorer(path)
  })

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
