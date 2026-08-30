import { describe, expect, test } from 'bun:test'
import {
  applyLayerOverride,
  diffEffectiveKeys,
  effectiveConfigurationValue,
  inspectConfigurationValue,
  normalizeSettingsRoot,
  parseSettingsObject,
  stringifySettingsObject,
} from './configuration-layers'

describe('configuration-layers', () => {
  test('normalizeSettingsRoot', () => {
    expect(normalizeSettingsRoot('/foo/bar/')).toBe('/foo/bar')
    expect(normalizeSettingsRoot('C:\\proj\\')).toBe('C:/proj')
  })

  test('effective value prefers project over user over default', () => {
    const defaults = new Map<string, unknown>([['a', 1]])
    const user = { a: 2, b: 3 }
    const project = { a: 4 }
    expect(effectiveConfigurationValue('a', { defaults, user, project })).toBe(4)
    expect(effectiveConfigurationValue('b', { defaults, user, project })).toBe(3)
    expect(effectiveConfigurationValue('missing', { defaults, user, project })).toBeUndefined()
  })

  test('inspect reports each layer', () => {
    const defaults = new Map<string, unknown>([['x', 'def']])
    const result = inspectConfigurationValue('x', {
      defaults,
      user: { x: 'user' },
      project: { x: 'proj' },
    })
    expect(result).toEqual({
      key: 'x',
      defaultValue: 'def',
      userValue: 'user',
      projectValue: 'proj',
      effectiveValue: 'proj',
    })
  })

  test('applyLayerOverride removes on undefined', () => {
    expect(applyLayerOverride({ a: 1 }, 'a', undefined)).toEqual({})
    expect(applyLayerOverride({ a: 1 }, 'b', 2)).toEqual({ a: 1, b: 2 })
  })

  test('diffEffectiveKeys when project layer clears', () => {
    const defaults = new Map<string, unknown>([['t', 'light']])
    const changed = diffEffectiveKeys({
      defaults,
      prevUser: {},
      prevProject: { t: 'dark' },
      nextUser: {},
      nextProject: {},
    })
    expect(changed).toContain('t')
  })

  test('parse/stringify settings object', () => {
    expect(parseSettingsObject('{"a":1}')).toEqual({ a: 1 })
    expect(parseSettingsObject('[]')).toEqual({})
    expect(stringifySettingsObject({ a: 1 })).toContain('"a": 1')
  })
})
