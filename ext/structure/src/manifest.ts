import type { ExtensionManifest } from '@4d/ide-extension-api'
import readme from '../README.md?raw'

export const contributes: ExtensionManifest = {
  id: '4d.structure',
  displayName: 'Structure Editor',
  description: 'Editor for catalog.4DCatalog structure documents.',
  version: '0.1.0',
  publisher: '4D',
  icon: 'database',
  readme,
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
    settings: [{ id: '4d.structure', title: 'Structure', order: 30 }],
    configuration: {
      properties: {
        showFieldTypes: {
          type: 'boolean',
          default: true,
          description: 'Show field types in the structure editor',
        },
      },
    },
  },
}
