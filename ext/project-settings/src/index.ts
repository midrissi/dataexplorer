import type { ExtensionContext } from '@4d/ide-extension-api'
import { SettingsEditorPane } from './settings-editor-pane'

export { contributes } from './manifest'

export async function activate(ctx: ExtensionContext): Promise<void> {
  ctx.window.registerEditorProvider('4d.project-settings', SettingsEditorPane)
}

export function deactivate(): void {}
