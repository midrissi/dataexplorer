import type {
  ConfigurationContribution,
  SettingsSectionContribution,
} from './configuration'
import type { LanguageServerContribution } from './lsp'

export interface ExtensionManifest {
  id: string
  displayName: string
  contributes: ExtensionContributes
}

export interface ExtensionContributes {
  editors?: EditorContribution[]
  views?: {
    sidebar?: ViewContribution[]
    panel?: ViewContribution[]
  }
  commands?: CommandContribution[]
  languages?: LanguageContribution[]
  languageServers?: LanguageServerContribution[]
  keybindings?: KeybindingContribution[]
  debug?: DebugContribution[]
  settings?: SettingsSectionContribution[]
  configuration?: ConfigurationContribution
}

export type {
  ConfigurationContribution,
  ConfigurationPropertyEditor,
  ConfigurationPropertySchema,
  SettingsSectionContribution,
} from './configuration'
export type { LanguageServerContribution } from './lsp'

export interface EditorContribution {
  id: string
  label: string
  languages?: string[]
  filenamePatterns?: string[]
  priority?: number
}

export interface ViewContribution {
  id: string
  title: string
  icon?: string
}

export interface CommandContribution {
  id: string
  title: string
  category?: string
}

export interface LanguageContribution {
  id: string
  extensions: string[]
  aliases?: string[]
}

export interface KeybindingContribution {
  command: string
  key: string
  when?: string
}

export interface DebugContribution {
  type: string
  label: string
}
