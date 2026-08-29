import type { ExtensionManifest } from '@4d/ide-extension-api'
import readme from '../README.md?raw'

export const contributes: ExtensionManifest = {
  id: '4d.ai',
  displayName: 'AI Assistant',
  description: 'Sidebar chat for code generation and patch suggestions.',
  version: '0.1.0',
  publisher: '4D',
  icon: 'sparkles',
  readme,
  contributes: {
    views: {
      sidebar: [{ id: '4d.ai', title: 'AI', icon: 'sparkles' }],
    },
    commands: [
      { id: '4d.ai.generate', title: 'Generate Code', category: 'AI' },
      { id: '4d.ai.applyPatch', title: 'Apply AI Patch', category: 'AI' },
    ],
    settings: [{ id: '4d.ai', title: 'AI Assistant', order: 40 }],
    configuration: {
      properties: {
        enabled: {
          type: 'boolean',
          default: true,
          description: 'Enable the AI assistant sidebar',
        },
        includeCatalogContext: {
          type: 'boolean',
          default: true,
          description: 'Include catalog summary in AI prompts by default',
        },
      },
    },
  },
}
