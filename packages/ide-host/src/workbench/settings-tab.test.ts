import { describe, expect, it } from 'bun:test'
import { isSettingsTabPath, SETTINGS_TAB_PATH, settingsJsonCommandForScope } from './settings-tab'

describe('settingsJsonCommandForScope', () => {
  it('opens user JSON by default and project JSON in project scope', () => {
    expect(settingsJsonCommandForScope()).toBe('4d.preferences.openUserSettingsJson')
    expect(settingsJsonCommandForScope('user')).toBe('4d.preferences.openUserSettingsJson')
    expect(settingsJsonCommandForScope('project')).toBe('4d.preferences.openProjectSettingsJson')
  })
})

describe('isSettingsTabPath', () => {
  it('matches only the Settings UI virtual tab', () => {
    expect(isSettingsTabPath(SETTINGS_TAB_PATH)).toBe(true)
    expect(isSettingsTabPath('/Users/me/.4dcode/settings.json')).toBe(false)
  })
})
