import type { ExtensionManifest } from '@4d/ide-extension-api'
import readme from '../README.md?raw'

export const contributes: ExtensionManifest = {
  id: '4d.lsp',
  displayName: '4D Language Server',
  description: 'Connects the IDE to tool4d for IntelliSense and diagnostics.',
  version: '0.1.0',
  publisher: '4D',
  icon: 'server',
  readme,
  contributes: {
    languageServers: [
      {
        id: '4d.tool4d',
        languages: ['4d'],
        label: '4D Language Server (tool4d)',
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
        title: 'Open tool4d Settings',
        category: 'Language Server',
      },
      {
        id: '4d.lsp.startSession',
        title: 'Start tool4d Session',
        category: 'Language Server',
      },
    ],
    settings: [
      {
        id: '4d.lsp.tool4d',
        title: 'tool4d',
        description: 'Binary path and language server processes',
        order: 20,
      },
    ],
    configuration: {
      title: 'Language Server',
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
        outputVerbosity: {
          type: 'string',
          enum: ['off', 'info', 'verbose', 'trace'],
          enumLabels: ['Off', 'Info', 'Verbose', 'Trace'],
          default: 'info',
          description: 'How much LSP traffic is written to the Output panel',
          order: 10,
        },
      },
    },
  },
}
