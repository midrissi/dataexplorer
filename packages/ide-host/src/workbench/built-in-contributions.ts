import type { ExtensionManifest } from '@4d/ide-extension-api'
import readme from '../../README.md?raw'
import { TextEditorPane } from './text-editor-pane'
import { workbenchMessages } from './workbench-messages'
import type { WorkbenchStore } from './workbench-store'

export const BUILTIN_EXTENSION_MANIFEST: ExtensionManifest = {
  id: 'workbench',
  displayName: 'meta.displayName',
  description: 'meta.description',
  version: '0.1.0',
  publisher: '4D',
  icon: 'layout-template',
  readme,
  messages: workbenchMessages,
  contributes: {
    editors: [
      {
        id: 'workbench.text',
        label: 'editors.text',
        filenamePatterns: ['**/*'],
        priority: -1000,
      },
    ],
    languages: [
      { id: 'plaintext', extensions: ['.txt'], aliases: ['Plain Text'] },
      { id: 'json', extensions: ['.json'], aliases: ['JSON'] },
      { id: 'xml', extensions: ['.xml', '.4dcatalog', '.4dsettings'], aliases: ['XML'] },
    ],
  },
}

export function registerBuiltInEditors(store: WorkbenchStore): void {
  store.getState().registerEditor('workbench.text', TextEditorPane)
}
