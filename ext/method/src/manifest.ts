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
    ai: {
      packs: [{ id: '4d.method', path: 'ai', priority: 60 }],
    },
    validation: [
      {
        id: '4dm-lsp',
        pattern: '**/*.4dm',
        strategy: 'lsp',
        languageId: '4d',
        hint: '4D methods and classes — must pass tool4d diagnostics when the language server is connected.',
      },
    ],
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
          order: 0,
        },
        formatOnType: {
          type: 'boolean',
          default: false,
          description: 'config.formatOnType.description',
          order: 5,
        },
        formatOnPaste: {
          type: 'boolean',
          default: false,
          description: 'config.formatOnPaste.description',
          order: 6,
        },
        showLineNumbers: {
          type: 'boolean',
          default: true,
          description: 'config.showLineNumbers.description',
          order: 10,
        },
        highlightActiveLine: {
          type: 'boolean',
          default: true,
          description: 'config.highlightActiveLine.description',
          order: 15,
        },
        minimap: {
          type: 'boolean',
          default: true,
          description: 'config.minimap.description',
          order: 20,
        },
        wordWrap: {
          type: 'boolean',
          default: false,
          description: 'config.wordWrap.description',
          order: 25,
        },
        fontSizeDelta: {
          type: 'number',
          default: -2,
          description: 'config.fontSizeDelta.description',
          order: 30,
        },
        tabSize: {
          type: 'number',
          default: 2,
          description: 'config.tabSize.description',
          order: 35,
        },
        insertSpaces: {
          type: 'boolean',
          default: true,
          description: 'config.insertSpaces.description',
          order: 40,
        },
        renderWhitespace: {
          type: 'string',
          enum: ['none', 'boundary', 'selection', 'trailing', 'all'],
          enumLabels: [
            'config.renderWhitespace.none',
            'config.renderWhitespace.boundary',
            'config.renderWhitespace.selection',
            'config.renderWhitespace.trailing',
            'config.renderWhitespace.all',
          ],
          default: 'none',
          description: 'config.renderWhitespace.description',
          order: 45,
        },
        scrollBeyondLastLine: {
          type: 'boolean',
          default: false,
          description: 'config.scrollBeyondLastLine.description',
          order: 50,
        },
        showToolbar: {
          type: 'boolean',
          default: true,
          description: 'config.showToolbar.description',
          order: 55,
        },
        toolbarPosition: {
          type: 'string',
          enum: ['top', 'bottom'],
          enumLabels: ['config.toolbarPosition.top', 'config.toolbarPosition.bottom'],
          default: 'top',
          description: 'config.toolbarPosition.description',
          order: 60,
        },
      },
    },
  },
}
