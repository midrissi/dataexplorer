import type { ExtensionContext } from '@4d/ide-extension-api'
import { registerProjectSettingsAiPack } from './register-ai-pack'
import { SettingsEditorPane } from './settings-editor-pane'

export { contributes } from './manifest'

export async function activate(ctx: ExtensionContext): Promise<void> {
  registerProjectSettingsAiPack(ctx)
  ctx.window.registerEditorProvider('4d.project-settings', SettingsEditorPane)
}

export function deactivate(): void {}
