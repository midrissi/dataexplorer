import { describe, expect, test } from 'bun:test'
import {
  extensionSupportsHostEnvironment,
  resolveExtensionEnvironments,
} from './extension-environment'

describe('resolveExtensionEnvironments', () => {
  test('defaults missing environments to desktop-only', () => {
    expect(resolveExtensionEnvironments({})).toEqual(['desktop'])
    expect(resolveExtensionEnvironments({ environments: [] })).toEqual(['desktop'])
  })

  test('keeps declared environments', () => {
    expect(resolveExtensionEnvironments({ environments: ['browser', 'desktop'] })).toEqual([
      'browser',
      'desktop',
    ])
  })
})

describe('extensionSupportsHostEnvironment', () => {
  test('matches host', () => {
    expect(extensionSupportsHostEnvironment({ environments: ['browser'] }, 'browser')).toBe(true)
    expect(extensionSupportsHostEnvironment({ environments: ['desktop'] }, 'browser')).toBe(false)
  })
})
