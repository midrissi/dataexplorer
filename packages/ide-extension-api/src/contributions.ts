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
  /** Project-relative glob patterns mapped to explorer icons. */
  fileIcons?: FileIconContribution[]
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

/** Maps project-relative paths to an explorer icon (Lucide icon id + optional color class). */
export interface FileIconContribution {
  /** Glob matched against the project-relative path (`Sources/Classes/Foo.4dm`). Supports `*` and `**`. */
  pattern: string
  /** Lucide icon name in kebab-case, e.g. `function-square`, `shield`, `braces`. */
  icon: string
  /** Tailwind color class applied to the icon, e.g. `text-sky-500`. */
  color?: string
  /** Higher priority wins when multiple patterns match. @default 0 */
  priority?: number
  /** Match files, directories, or both. @default 'file' */
  when?: 'file' | 'directory' | 'both'
}
