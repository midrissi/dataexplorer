/** Stable virtual path for the 4D Code settings editor tab. */
export const SETTINGS_TAB_PATH = '/4d-ide/Settings'

/** Built-in editor contribution id for {@link SettingsPanel}. */
export const SETTINGS_EDITOR_ID = 'workbench.settings'

export function isSettingsTabPath(path: string): boolean {
  return path === SETTINGS_TAB_PATH
}
