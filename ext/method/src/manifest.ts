import { defineExtensionReadme, type ExtensionManifest } from '@4d/ide-extension-api'
import readmeDe from '../README.de.md?raw'
import readmeEs from '../README.es.md?raw'
import readmeFr from '../README.fr.md?raw'
import readmeIt from '../README.it.md?raw'
import readme from '../README.md?raw'
import readmeNl from '../README.nl.md?raw'
import { methodMessages } from './messages'

const docs = defineExtensionReadme(readme, {
  de: readmeDe,
  es: readmeEs,
  fr: readmeFr,
  it: readmeIt,
  nl: readmeNl,
})

export const contributes: ExtensionManifest = {
  id: '4d.method',
  displayName: 'meta.displayName',
  description: 'meta.description',
  version: '0.1.0',
  publisher: '4D',
  environments: ['browser', 'desktop'],
  icon: 'code-2',
  extensionDependencies: ['4d.lsp'],
  ...docs,
  messages: methodMessages,
  contributes: {
    editors: [
      {
        id: '4d.method',
        label: 'editors.method',
        languages: ['4d'],
        filenamePatterns: ['**/*.4dm'],
        priority: 10,
      },
    ],
    languages: [{ id: '4d', extensions: ['.4dm'], aliases: ['4D', '4dm'] }],
    commands: [
      { id: '4d.method.format', title: 'commands.format', category: 'commands.category' },
      { id: '4d.debug.start', title: 'commands.debugStart', category: 'commands.debugCategory' },
      { id: '4d.debug.stop', title: 'commands.debugStop', category: 'commands.debugCategory' },
    ],
    views: {
      panel: [{ id: '4d.debug', title: 'views.debug' }],
    },
    debug: [{ type: '4d', label: 'debug.label' }],
    settings: [{ id: '4d.method', title: 'settings.title', order: 20 }],
    configuration: {
      properties: {
        formatOnSave: {
          type: 'boolean',
          default: false,
          description: 'config.formatOnSave.description',
        },
        minimap: {
          type: 'boolean',
          default: true,
          description: 'config.minimap.description',
        },
        wordWrap: {
          type: 'boolean',
          default: false,
          description: 'config.wordWrap.description',
        },
      },
    },
  },
}
