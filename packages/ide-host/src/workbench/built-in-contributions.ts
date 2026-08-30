import { defineExtensionReadme, type ExtensionManifest } from '@4d/ide-extension-api'
import readme from '../../README.md?raw'
import { ExtensionsEditorPane } from './extensions-editor-pane'
import { EXTENSIONS_EDITOR_ID, EXTENSIONS_TAB_PATH } from './extensions-tab'
import { HexEditorPane } from './hex-editor-pane'
import { workbenchMessages } from './messages'
import readmeDe from './README.de.md?raw'
import readmeEs from './README.es.md?raw'
import readmeFr from './README.fr.md?raw'
import readmeIt from './README.it.md?raw'
import readmeNl from './README.nl.md?raw'
import { SettingsEditorPane } from './settings-editor-pane'
import { SETTINGS_EDITOR_ID, SETTINGS_TAB_PATH } from './settings-tab'
import { TextEditorPane } from './text-editor-pane'
import type { WorkbenchStore } from './workbench-store'

const docs = defineExtensionReadme(readme, {
  de: readmeDe,
  es: readmeEs,
  fr: readmeFr,
  it: readmeIt,
  nl: readmeNl,
})

export const BUILTIN_EXTENSION_MANIFEST: ExtensionManifest = {
  id: 'workbench',
  displayName: 'meta.displayName',
  description: 'meta.description',
  version: '0.1.0',
  publisher: '4D',
  environments: ['browser', 'desktop'],
  icon: 'layout-template',
  ...docs,
  messages: workbenchMessages,
  contributes: {
    editors: [
      {
        id: SETTINGS_EDITOR_ID,
        label: 'editors.settings',
        filenamePatterns: [SETTINGS_TAB_PATH, '**/4d-ide/Settings', '**/.4dcode/settings.json'],
        priority: 2000,
      },
      {
        id: EXTENSIONS_EDITOR_ID,
        label: 'editors.extensions',
        filenamePatterns: [EXTENSIONS_TAB_PATH, '**/4d-ide/Extensions'],
        priority: 2000,
      },
      {
        id: 'workbench.hex',
        label: 'editors.hex',
        filenamePatterns: ['**/*'],
        /** Below the text fallback so Open With lists it, but automatic open stays text. */
        priority: -1100,
      },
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
      { id: 'dotenv', extensions: ['.env'], aliases: ['Dotenv'] },
    ],
  },
}

export function registerBuiltInEditors(store: WorkbenchStore): void {
  store.getState().registerEditor(SETTINGS_EDITOR_ID, SettingsEditorPane)
  store.getState().registerEditor(EXTENSIONS_EDITOR_ID, ExtensionsEditorPane)
  store.getState().registerEditor('workbench.hex', HexEditorPane)
  store.getState().registerEditor('workbench.text', TextEditorPane)
}
