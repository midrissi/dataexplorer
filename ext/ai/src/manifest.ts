import { defineExtensionReadme, type ExtensionManifest } from '@4d/ide-extension-api'
import readmeDe from '../README.de.md?raw'
import readmeEs from '../README.es.md?raw'
import readmeFr from '../README.fr.md?raw'
import readmeIt from '../README.it.md?raw'
import readme from '../README.md?raw'
import readmeNl from '../README.nl.md?raw'
import { aiMessages } from './messages'

const docs = defineExtensionReadme(readme, {
  de: readmeDe,
  es: readmeEs,
  fr: readmeFr,
  it: readmeIt,
  nl: readmeNl,
})

export const contributes: ExtensionManifest = {
  id: '4d.ai',
  displayName: 'meta.displayName',
  description: 'meta.description',
  version: '0.1.0',
  publisher: '4D',
  environments: ['browser', 'desktop'],
  icon: 'sparkles',
  ...docs,
  messages: aiMessages,
  contributes: {
    views: {
      sidebar: [{ id: '4d.ai', title: 'views.sidebar', icon: 'sparkles' }],
    },
    commands: [
      { id: '4d.ai.generate', title: 'commands.generate', category: 'commands.category' },
      { id: '4d.ai.applyPatch', title: 'commands.applyPatch', category: 'commands.category' },
    ],
    settings: [{ id: '4d.ai', title: 'settings.title', order: 40 }],
    configuration: {
      properties: {
        enabled: {
          type: 'boolean',
          default: true,
          description: 'config.enabled.description',
        },
        includeCatalogContext: {
          type: 'boolean',
          default: true,
          description: 'config.includeCatalogContext.description',
        },
      },
    },
  },
}
