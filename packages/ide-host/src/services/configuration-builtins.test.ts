import { describe, expect, it } from 'bun:test'
import {
  isProjectSettingsJsonPath,
  isSettingsJsonPath,
  isVirtualSettingsPath,
  projectSettingsFilePath,
  VIRTUAL_PROJECT_SETTINGS_PATH,
  VIRTUAL_USER_SETTINGS_PATH,
} from './configuration-builtins'

describe('isSettingsJsonPath', () => {
  it('matches user and project settings files', () => {
    expect(isSettingsJsonPath('/Users/me/.4dcode/settings.json')).toBe(true)
    expect(isSettingsJsonPath('/proj/.4dcode/settings.json')).toBe(true)
    expect(isSettingsJsonPath(VIRTUAL_USER_SETTINGS_PATH)).toBe(true)
    expect(isSettingsJsonPath(VIRTUAL_PROJECT_SETTINGS_PATH)).toBe(true)
  })

  it('rejects other json files', () => {
    expect(isSettingsJsonPath('/proj/Sources/file.json')).toBe(false)
    expect(isSettingsJsonPath('/4d-ide/Settings')).toBe(false)
  })
})

describe('isProjectSettingsJsonPath', () => {
  it('matches only the open project settings file', () => {
    const root = '/proj'
    expect(isProjectSettingsJsonPath(projectSettingsFilePath(root), root)).toBe(true)
    expect(isProjectSettingsJsonPath('/Users/me/.4dcode/settings.json', root)).toBe(false)
    expect(isVirtualSettingsPath(VIRTUAL_PROJECT_SETTINGS_PATH)).toBe(true)
  })
})
