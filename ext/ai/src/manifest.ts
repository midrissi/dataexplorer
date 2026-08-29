import type { ExtensionManifest } from '@4d/ide-extension-api'
import readme from '../README.md?raw'
import { aiMessages } from './messages'

export const contributes: ExtensionManifest = {
  id: '4d.ai',
  displayName: 'meta.displayName',
  description: 'meta.description',
  version: '0.1.0',
  publisher: '4D',
  icon: 'sparkles',
  readme,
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
