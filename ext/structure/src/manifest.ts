import { defineExtensionReadme, type ExtensionManifest } from '@4d/ide-extension-api'
import readmeDe from '../README.de.md?raw'
import readmeEs from '../README.es.md?raw'
import readmeFr from '../README.fr.md?raw'
import readmeIt from '../README.it.md?raw'
import readme from '../README.md?raw'
import readmeNl from '../README.nl.md?raw'
import { structureMessages } from './messages'

const docs = defineExtensionReadme(readme, {
  de: readmeDe,
  es: readmeEs,
  fr: readmeFr,
  it: readmeIt,
  nl: readmeNl,
})

export const contributes: ExtensionManifest = {
  id: '4d.structure',
  displayName: 'meta.displayName',
  description: 'meta.description',
  version: '0.1.0',
  publisher: '4D',
  environments: ['browser', 'desktop'],
  icon: 'database',
  ...docs,
  messages: structureMessages,
  contributes: {
    ai: {
      packs: [{ id: '4d.structure', path: 'ai', priority: 70 }],
    },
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
