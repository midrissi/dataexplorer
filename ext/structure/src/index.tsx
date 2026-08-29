import type { ExtensionContext, ExtensionManifest } from '@4d/ide-extension-api'
import readme from '../README.md?raw'
import { StructureEditorPane } from './structure-editor-pane'

export const contributes: ExtensionManifest = {
  id: '4d.structure',
  displayName: 'Structure Editor',
  description: 'Editor for catalog.4DCatalog structure documents.',
  version: '0.1.0',
  publisher: '4D',
  icon: 'database',
  readme,
  contributes: {
    editors: [
      {
        id: '4d.structure',
        label: 'Structure',
        filenamePatterns: ['**/catalog.4DCatalog'],
        priority: 10,
      },
    ],
    commands: [{ id: '4d.structure.open', title: 'Open Structure', category: 'Structure' }],
    settings: [{ id: '4d.structure', title: 'Structure', order: 30 }],
    configuration: {
      properties: {
        showFieldTypes: {
          type: 'boolean',
          default: true,
          description: 'Show field types in the structure editor',
        },
      },
    },
  },
}

export async function activate(ctx: ExtensionContext): Promise<void> {
  const { ConfigurationForm } = await import('@4d/ide-host')
  ctx.settings.registerSection('4d.structure', ({ extensionId }) => (
    <ConfigurationForm extensionId={extensionId} title="Structure" />
  ))

  ctx.window.registerEditorProvider('4d.structure', StructureEditorPane)

  ctx.commands.registerCommand('4d.structure.open', async () => {
    const info = ctx.project.getInfo()
    if (!info) return
    const path = `${info.sourcesPath}/catalog.4DCatalog`
    const { createUri } = await import('@4d/ide-extension-api')
    await ctx.window.openEditor(createUri(path))
  })
}

export function deactivate(): void {}
