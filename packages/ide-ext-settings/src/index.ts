import type { ExtensionContext, ExtensionManifest } from '@4d/ide-extension-api'
import { SettingsEditorPane } from './settings-editor-pane'

export const contributes: ExtensionManifest = {
  id: '4d.settings',
  displayName: 'Project Settings',
  contributes: {
    editors: [
      {
        id: '4d.settings',
        label: '4D Settings',
        filenamePatterns: ['**/settings.4DSettings'],
        priority: 10,
      },
    ],
  },
}

export async function activate(ctx: ExtensionContext): Promise<void> {
  ctx.window.registerEditorProvider('4d.settings', SettingsEditorPane)
}

export function deactivate(): void {}
