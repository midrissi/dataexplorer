import { describe, expect, it } from 'bun:test'
import { settingsJsonEditorOptions } from './open-settings-json'

describe('settingsJsonEditorOptions', () => {
  it('opens settings.json in the text editor, not the Settings UI', () => {
    expect(settingsJsonEditorOptions('settings.json')).toEqual({
      languageId: 'json',
      preview: false,
      editorId: 'workbench.text',
      label: 'settings.json',
    })
  })
})
