import { defineExtensionReadme, type ExtensionManifest } from '@4d/ide-extension-api'
import readmeDe from '../README.de.md?raw'
import readmeEs from '../README.es.md?raw'
import readmeFr from '../README.fr.md?raw'
import readmeIt from '../README.it.md?raw'
import readme from '../README.md?raw'
import readmeNl from '../README.nl.md?raw'
import { preferencesMessages } from './messages'

const docs = defineExtensionReadme(readme, {
  de: readmeDe,
  es: readmeEs,
  fr: readmeFr,
  it: readmeIt,
  nl: readmeNl,
})

export const contributes: ExtensionManifest = {
  id: '4d.preferences',
  displayName: 'meta.displayName',
  description: 'meta.description',
  version: '0.1.0',
  publisher: '4D',
  environments: ['browser', 'desktop'],
  icon: 'settings-2',
  ...docs,
  messages: preferencesMessages,
  contributes: {
    titleBar: [
      {
        id: '4d.extensions',
        title: 'views.extensions',
        icon: 'blocks',
        command: '4d.extensions.open',
        alignment: 'right',
        priority: 10,
      },
      {
        id: '4d.preferences',
        title: 'views.settings',
        icon: 'settings',
        command: '4d.preferences.open',
        alignment: 'right',
        priority: 20,
      },
    ],
    commands: [
      { id: '4d.preferences.open', title: 'commands.open', category: 'commands.category' },
      {
        id: '4d.preferences.openUserSettingsJson',
        title: 'commands.openUserSettingsJson',
        category: 'commands.category',
      },
      {
        id: '4d.preferences.openProjectSettingsJson',
        title: 'commands.openProjectSettingsJson',
        category: 'commands.category',
      },
      {
        id: '4d.extensions.open',
        title: 'commands.showExtensions',
        category: 'commands.extensionsCategory',
      },
    ],
    settings: [
      {
        id: '4d.preferences.general',
        title: 'settings.general',
        description: 'settings.generalDescription',
        order: 0,
      },
      {
        id: '4d.preferences.output',
        title: 'settings.output',
        description: 'settings.outputDescription',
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
        enablePreview: {
          type: 'boolean',
          default: true,
          description: 'config.enablePreview.description',
          order: 1,
        },
        reopenLastProject: {
          type: 'boolean',
          default: true,
          description: 'Reopen the last project when 4D Code starts',
          order: 2,
        },
        closeTabWhenFileRemoved: {
          type: 'boolean',
          default: false,
          description:
            'Close the editor tab when a file is deleted on disk, instead of keeping it open as modified',
          order: 3,
        },
        fileAssociations: {
          type: 'array',
          default: ['*.4DProject=json'],
          description: 'Map glob patterns to language modes',
          editor: 'file-associations',
          order: 4,
        },
      },
    },
  },
}
