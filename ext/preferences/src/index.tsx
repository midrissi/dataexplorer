import type { ExtensionContext } from '@4d/ide-extension-api'
import { ConfigurationForm, OutputVerbositySettings, useWorkbenchStore } from '@4d/ide-host'

export { contributes } from './manifest'

export async function activate(ctx: ExtensionContext): Promise<void> {
  ctx.settings.registerSection('4d.preferences.general', ({ extensionId }) => (
    <ConfigurationForm extensionId={extensionId} title="settings.section.4d.preferences.general" />
  ))

  ctx.settings.registerSection('4d.preferences.output', () => <OutputVerbositySettings />)

  ctx.commands.registerCommand('4d.preferences.open', () => {
    useWorkbenchStore.getState().setActiveSidebarView('4d.preferences')
  })

  ctx.commands.registerCommand('4d.extensions.open', () => {
    useWorkbenchStore.getState().setActiveSidebarView('4d.extensions')
  })
}

export function deactivate(): void {}
