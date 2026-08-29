import type { ExtensionContext, ExtensionManifest } from '@4d/ide-extension-api'
import { ConfigurationForm, OutputVerbositySettings, useWorkbenchStore } from '@4d/ide-host'
import readme from '../README.md?raw'

export const contributes: ExtensionManifest = {
  id: '4d.preferences',
  displayName: 'IDE Preferences',
  description: 'Settings UI and tooling preferences for the 4D IDE.',
  version: '0.1.0',
  publisher: '4D',
  icon: 'settings-2',
  readme,
  contributes: {
    views: {
      sidebar: [
        { id: '4d.preferences', title: 'Settings', icon: 'settings' },
        { id: '4d.extensions', title: 'Extensions', icon: 'blocks' },
      ],
    },
    commands: [
      { id: '4d.preferences.open', title: 'Open Settings', category: 'Preferences' },
      {
        id: '4d.extensions.open',
        title: 'Extensions: Show Extensions',
        category: 'Extensions',
      },
    ],
    settings: [
      {
        id: '4d.preferences.general',
        title: 'General',
        description: 'Editor behavior and file associations',
        order: 0,
      },
      {
        id: '4d.preferences.output',
        title: 'Output',
        description: 'Extension logging verbosity',
        order: 10,
      },
    ],
    configuration: {
      title: 'General',
      properties: {
        confirmCloseDirtyTab: {
          type: 'boolean',
          default: true,
          description: 'Ask for confirmation before closing tabs with unsaved changes',
          order: 0,
        },
        reopenLastProject: {
          type: 'boolean',
          default: true,
          description: 'Reopen the last project when the IDE starts',
          order: 1,
        },
        fileAssociations: {
          type: 'array',
          default: ['*.4DProject=json'],
          description:
            'Map glob patterns to language modes (one per line: pattern=languageId). Example: *.4DProject=json',
          order: 2,
        },
      },
    },
  },
}

export async function activate(ctx: ExtensionContext): Promise<void> {
  ctx.settings.registerSection('4d.preferences.general', ({ extensionId }) => (
    <ConfigurationForm extensionId={extensionId} title="General" />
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
