import type { ExtensionContext, ExtensionManifest } from '@4d/ide-extension-api'
import {
  ConfigurationForm,
  OutputVerbositySettings,
  Tool4dSessionsSettings,
  useWorkbenchStore,
} from '@4d/ide-host'

export const contributes: ExtensionManifest = {
  id: '4d.preferences',
  displayName: 'IDE Preferences',
  contributes: {
    views: {
      sidebar: [{ id: '4d.preferences', title: 'Settings', icon: 'settings' }],
    },
    commands: [{ id: '4d.preferences.open', title: 'Open Settings', category: 'Preferences' }],
    settings: [
      {
        id: '4d.preferences.general',
        title: 'General',
        description: 'Appearance, language, and tooling',
        order: 0,
      },
      {
        id: '4d.preferences.output',
        title: 'Output',
        description: 'Extension logging verbosity',
        order: 10,
      },
      {
        id: '4d.preferences.tool4d',
        title: 'tool4d',
        description: 'Language server processes',
        order: 20,
      },
    ],
    configuration: {
      title: 'General',
      properties: {
        tool4dPath: {
          type: 'string',
          default: '',
          description: 'Custom path to tool4d or tool4d.app (leave empty for auto-discovery)',
          order: 0,
          editor: 'executable-path',
        },
        autoStartLsp: {
          type: 'boolean',
          default: true,
          description: 'Start the language server when a project is opened',
          order: 1,
        },
        confirmCloseDirtyTab: {
          type: 'boolean',
          default: true,
          description: 'Ask for confirmation before closing tabs with unsaved changes',
          order: 2,
        },
        reopenLastProject: {
          type: 'boolean',
          default: true,
          description: 'Reopen the last project when the IDE starts',
          order: 3,
        },
        fileAssociations: {
          type: 'array',
          default: ['*.4DProject=json'],
          description:
            'Map glob patterns to language modes (one per line: pattern=languageId). Example: *.4DProject=json',
          order: 4,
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

  ctx.settings.registerSection('4d.preferences.tool4d', () => <Tool4dSessionsSettings />)

  ctx.commands.registerCommand('4d.preferences.open', () => {
    useWorkbenchStore.getState().setActiveSidebarView('4d.preferences')
  })
}

export function deactivate(): void {}
