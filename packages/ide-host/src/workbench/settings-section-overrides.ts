import type { ConfigurationTarget, ExtensionManifest } from '@4d/ide-extension-api'
import { configurationStore } from '../services/configuration-store'
import { OUTPUT_VERBOSITY_PROPERTY } from '../services/output-verbosity'
import { TERMINAL_SHELL_SETTING } from './terminal/terminal-store'

/** Built-in keys shown on the General settings page (not under `4d.preferences.*`). */
const GENERAL_BUILTIN_KEYS = [
  'workbench.themeMode',
  'workbench.colorTheme',
  'workbench.locale',
  TERMINAL_SHELL_SETTING,
] as const

/**
 * Configuration keys edited by a settings sidebar section.
 * Used to show an override indicator on the nav item.
 */
export function configKeysForSettingsSection(
  sectionId: string,
  extensionId: string,
  manifests: readonly ExtensionManifest[]
): string[] {
  if (sectionId === '4d.preferences.general') {
    return [...GENERAL_BUILTIN_KEYS, ...configurationStore.listKeys('4d.preferences')]
  }
  if (sectionId === '4d.preferences.output') {
    return manifests.flatMap((manifest) => {
      if (!manifest.contributes.configuration?.properties?.[OUTPUT_VERBOSITY_PROPERTY]) {
        return []
      }
      return [`${manifest.id}.${OUTPUT_VERBOSITY_PROPERTY}`]
    })
  }
  if (sectionId === '4d.lsp.tool4d') {
    return configurationStore
      .listKeys('4d.lsp')
      .filter((key) => key === '4d.lsp.tool4dPath' || key === '4d.lsp.autoStartLsp')
  }
  return configurationStore.listKeys(extensionId)
}

/** True when the current scope has at least one override among `keys`. */
export function settingsSectionHasOverride(
  keys: readonly string[],
  scope: ConfigurationTarget
): boolean {
  for (const key of keys) {
    const inspected = configurationStore.inspect(key)
    if (scope === 'project') {
      if (inspected.projectValue !== undefined) return true
    } else if (inspected.userValue !== undefined) {
      return true
    }
  }
  return false
}

/** Clear every override in `keys` for the current scope (restore inherited / default). */
export async function resetSettingsSectionOverrides(
  keys: readonly string[],
  scope: ConfigurationTarget
): Promise<number> {
  let cleared = 0
  for (const key of keys) {
    const inspected = configurationStore.inspect(key)
    const has =
      scope === 'project' ? inspected.projectValue !== undefined : inspected.userValue !== undefined
    if (!has) continue
    await configurationStore.update(key, undefined, scope)
    cleared += 1
  }
  return cleared
}
