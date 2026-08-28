import type { ExtensionContext, ExtensionManifest } from '@4d/ide-extension-api'
import { StructureEditorPane } from './structure-editor-pane'

export const contributes: ExtensionManifest = {
  id: '4d.structure',
  displayName: 'Structure Editor',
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
  },
}

export async function activate(ctx: ExtensionContext): Promise<void> {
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
