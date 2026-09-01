import { defineExtensionReadme, type ExtensionManifest } from '@4d/ide-extension-api'
import readmeDe from '../README.de.md?raw'
import readmeEs from '../README.es.md?raw'
import readmeFr from '../README.fr.md?raw'
import readmeIt from '../README.it.md?raw'
import readme from '../README.md?raw'
import readmeNl from '../README.nl.md?raw'
import { lspMessages } from './messages'

const docs = defineExtensionReadme(readme, {
  de: readmeDe,
  es: readmeEs,
  fr: readmeFr,
  it: readmeIt,
  nl: readmeNl,
})

export const contributes: ExtensionManifest = {
  id: '4d.lsp',
  displayName: 'meta.displayName',
  description: 'meta.description',
  version: '0.1.0',
  publisher: '4D',
  environments: ['desktop'],
  icon: 'server',
  ...docs,
  messages: lspMessages,
  contributes: {
    ai: {
      packs: [{ id: '4d.lsp', path: 'ai', priority: 65 }],
    },
    languageServers: [
      {
        id: '4d.tool4d',
        languages: ['4d'],
        label: 'lsp.label',
      },
    ],
    statusBar: [
      {
        id: '4d.lsp',
        alignment: 'right',
        priority: 100,
      },
    ],
    commands: [
      {
        id: '4d.lsp.openTool4dSettings',
        title: 'commands.openSettings',
        category: 'commands.category',
      },
      {
        id: '4d.lsp.startSession',
        title: 'commands.startSession',
        category: 'commands.category',
      },
      {
        id: '4d.lsp.pickTool4dPath',
        title: 'commands.chooseTool4d',
        category: 'commands.category',
      },
    ],
    settings: [
      {
        id: '4d.lsp.tool4d',
        title: 'settings.title',
        description: 'settings.description',
        order: 20,
      },
    ],
    configuration: {
      title: 'config.title',
      properties: {
        tool4dPath: {
          type: 'string',
          default: '',
          description: 'config.tool4dPath.description',
          order: 0,
          editor: 'executable-path',
        },
        autoStartLsp: {
          type: 'boolean',
          default: true,
          description: 'config.autoStartLsp.description',
          order: 1,
        },
        outputVerbosity: {
          type: 'string',
          enum: ['off', 'info', 'verbose', 'trace'],
          enumLabels: [
            'output.verbosity.off',
            'output.verbosity.info',
            'output.verbosity.verbose',
            'output.verbosity.trace',
          ],
          default: 'info',
          description: 'config.outputVerbosity.description',
          order: 10,
        },
      },
    },
  },
}
