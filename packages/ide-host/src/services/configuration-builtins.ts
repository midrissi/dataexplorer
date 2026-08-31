import type { ConfigurationPropertySchema } from '@4d/ide-extension-api'
import { defaultTheme, type ThemeName, themes } from '@4d/ui'
import { DEFAULT_WORKBENCH_LAYOUT } from '../lib/workbench-layout-defaults'

const themeNames = Object.keys(themes) as ThemeName[]

/** Built-in workbench settings (no extension id prefix). */
export const WORKBENCH_CONFIGURATION_PROPERTIES: Record<string, ConfigurationPropertySchema> = {
  'workbench.colorTheme': {
    type: 'string',
    default: defaultTheme,
    enum: themeNames,
    enumLabels: themeNames.map((name) => themes[name].name),
    description: 'settings.field.workbench.colorTheme.description',
    order: 0,
  },
  'workbench.themeMode': {
    type: 'string',
    default: 'light',
    enum: ['light', 'dark'],
    enumLabels: ['settings.themeMode.light', 'settings.themeMode.dark'],
    description: 'settings.field.workbench.themeMode.description',
    order: 1,
  },
  'workbench.locale': {
    type: 'string',
    default: 'en',
    enum: ['en', 'fr', 'nl', 'de', 'es', 'it'],
    enumLabels: ['English', 'Français', 'Nederlands', 'Deutsch', 'Español', 'Italiano'],
    description: 'settings.field.workbench.locale.description',
    order: 2,
  },
  'workbench.layout': {
    type: 'object',
    default: { ...DEFAULT_WORKBENCH_LAYOUT },
    description: 'settings.field.workbench.layout.description',
    order: 3,
  },
  'terminal.integrated.shell': {
    type: 'string',
    default: '',
    description: 'settings.field.terminal.integrated.shell.description',
    order: 10,
  },
}

export const USER_SETTINGS_LS_KEY = '4d-ide:settings:user'

export function projectSettingsLsKey(normalizedRoot: string): string {
  return `4d-ide:settings:project:${normalizedRoot}`
}

/** Browser virtual documents when no home directory / project file is available. */
export const VIRTUAL_USER_SETTINGS_PATH = '/4d-ide/settings-user.json'
export const VIRTUAL_PROJECT_SETTINGS_PATH = '/4d-ide/settings-project.json'

export function userSettingsFilePath(homeDir: string): string {
  return `${homeDir.replace(/\\/g, '/').replace(/\/+$/, '')}/.4dcode/settings.json`
}

export function projectSettingsFilePath(projectRoot: string): string {
  return `${projectRoot.replace(/\\/g, '/').replace(/\/+$/, '')}/.4dcode/settings.json`
}

export function isVirtualSettingsPath(path: string): boolean {
  const normalized = path.replace(/\\/g, '/')
  return normalized === VIRTUAL_USER_SETTINGS_PATH || normalized === VIRTUAL_PROJECT_SETTINGS_PATH
}

/** User or project settings.json (real `.4dcode/settings.json` or virtual fallback). */
export function isSettingsJsonPath(path: string): boolean {
  const normalized = path.replace(/\\/g, '/')
  if (isVirtualSettingsPath(normalized)) return true
  return normalized.endsWith('/.4dcode/settings.json')
}

/** Whether a document path is the project-layer settings.json (not user ~/.4dcode). */
export function isProjectSettingsJsonPath(
  path: string,
  projectRoot: string | null | undefined
): boolean {
  const normalized = path.replace(/\\/g, '/')
  if (normalized === VIRTUAL_PROJECT_SETTINGS_PATH) return true
  if (!normalized.endsWith('/.4dcode/settings.json') || !projectRoot) return false
  return normalized === projectSettingsFilePath(projectRoot)
}
