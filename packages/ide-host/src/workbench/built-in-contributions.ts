import type { ExtensionManifest } from '@4d/ide-extension-api'
import { TextEditorPane } from './text-editor-pane'
import type { WorkbenchStore } from './workbench-store'

export const BUILTIN_EXTENSION_MANIFEST: ExtensionManifest = {
  id: 'workbench',
  displayName: 'Workbench',
  contributes: {
    editors: [
      {
        id: 'workbench.text',
        label: 'Text Editor',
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
