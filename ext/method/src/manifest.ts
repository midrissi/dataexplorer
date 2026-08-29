import type { ExtensionManifest } from '@4d/ide-extension-api'
import readme from '../README.md?raw'

export const contributes: ExtensionManifest = {
  id: '4d.method',
  displayName: '4D Method Editor',
  description: 'Monaco editor for .4dm methods with LSP integration.',
  version: '0.1.0',
  publisher: '4D',
  icon: 'code-2',
  readme,
  contributes: {
    editors: [
      {
        id: '4d.method',
        label: '4D Method',
        languages: ['4d'],
        filenamePatterns: ['**/*.4dm'],
        priority: 10,
      },
    ],
    languages: [{ id: '4d', extensions: ['.4dm'], aliases: ['4D', '4dm'] }],
    commands: [
      { id: '4d.method.format', title: 'Format Document', category: '4D' },
      { id: '4d.debug.start', title: 'Start Debugging', category: 'Debug' },
      { id: '4d.debug.stop', title: 'Stop Debugging', category: 'Debug' },
    ],
    views: {
      panel: [{ id: '4d.debug', title: 'Debug' }],
    },
    debug: [{ type: '4d', label: '4D Debugger' }],
    settings: [{ id: '4d.method', title: 'Method Editor', order: 20 }],
    configuration: {
      properties: {
        formatOnSave: {
          type: 'boolean',
          default: false,
          description: 'Format .4dm files automatically on save',
        },
        minimap: {
          type: 'boolean',
          default: true,
          description: 'Show the editor minimap',
        },
        wordWrap: {
          type: 'boolean',
          default: false,
          description: 'Wrap long lines in the method editor',
        },
      },
    },
  },
}
