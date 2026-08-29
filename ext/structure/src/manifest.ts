import type { ExtensionManifest } from '@4d/ide-extension-api'
import readme from '../README.md?raw'
import { structureMessages } from './messages'

export const contributes: ExtensionManifest = {
  id: '4d.structure',
  displayName: 'meta.displayName',
  description: 'meta.description',
  version: '0.1.0',
  publisher: '4D',
  icon: 'database',
  readme,
  messages: structureMessages,
  contributes: {
    editors: [
      {
        id: '4d.structure',
        label: 'editors.structure',
        filenamePatterns: ['**/catalog.4DCatalog'],
        priority: 10,
      },
    ],
    commands: [{ id: '4d.structure.open', title: 'commands.open', category: 'commands.category' }],
    settings: [{ id: '4d.structure', title: 'settings.title', order: 30 }],
    configuration: {
      properties: {
        showFieldTypes: {
          type: 'boolean',
          default: true,
          description: 'config.showFieldTypes.description',
        },
      },
    },
  },
}
