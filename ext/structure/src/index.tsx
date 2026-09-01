import type { ExtensionContext } from '@4d/ide-extension-api'
import { registerStructureAiPack } from './register-ai-pack'
import { StructureEditorPane } from './structure-editor-pane'

export { contributes } from './manifest'

export async function activate(ctx: ExtensionContext): Promise<void> {
  registerStructureAiPack(ctx)
  const { ConfigurationForm } = await import('@4d/ide-host')
  ctx.settings.registerSection('4d.structure', ({ extensionId }) => (
    <ConfigurationForm extensionId={extensionId} title="settings.section.4d.structure" />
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
