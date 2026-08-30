import { describe, expect, test } from 'bun:test'
import { humanizeSettingLabel } from './humanize-setting-label'

describe('humanizeSettingLabel', () => {
  test('keeps SCM uppercase', () => {
    expect(humanizeSettingLabel('scmViewAsTree')).toBe('SCM View As Tree')
  })

  test('title-cases ordinary camelCase', () => {
    expect(humanizeSettingLabel('confirmDiscard')).toBe('Confirm Discard')
    expect(humanizeSettingLabel('autofetchSeconds')).toBe('Autofetch Seconds')
  })

  test('uppercases other known acronyms', () => {
    expect(humanizeSettingLabel('lspServerPath')).toBe('LSP Server Path')
    expect(humanizeSettingLabel('jsonOutline')).toBe('JSON Outline')
  })
})
