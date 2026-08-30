import { describe, expect, test } from 'bun:test'
import {
  buildExtensionEnvironmentIndex,
  extensionSupportsEffectiveHostEnvironment,
  extensionSupportsHostEnvironment,
  intersectEnvironments,
  resolveEffectiveEnvironments,
  resolveExtensionEnvironments,
} from './extension-environment'

describe('resolveExtensionEnvironments', () => {
  test('defaults missing / empty to desktop', () => {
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
  test('checks declared environments only', () => {
    expect(extensionSupportsHostEnvironment({ environments: ['browser'] }, 'browser')).toBe(true)
    expect(extensionSupportsHostEnvironment({ environments: ['desktop'] }, 'browser')).toBe(false)
  })
})

describe('intersectEnvironments / resolveEffectiveEnvironments', () => {
  test('intersects two lists', () => {
    expect(intersectEnvironments(['browser', 'desktop'], ['desktop'])).toEqual(['desktop'])
    expect(intersectEnvironments(['browser', 'desktop'], ['browser'])).toEqual(['browser'])
    expect(intersectEnvironments(['browser'], ['desktop'])).toEqual([])
  })

  test('core ∩ lsp → desktop only', () => {
    const byId = buildExtensionEnvironmentIndex([
      {
        id: '4d.core',
        environments: ['browser', 'desktop'],
        extensionDependencies: ['4d.lsp'],
      },
      { id: '4d.lsp', environments: ['desktop'] },
    ])
    expect(resolveEffectiveEnvironments('4d.core', byId)).toEqual(['desktop'])
    expect(resolveEffectiveEnvironments('4d.lsp', byId)).toEqual(['desktop'])
    expect(extensionSupportsEffectiveHostEnvironment('4d.core', byId, 'browser')).toBe(false)
    expect(extensionSupportsEffectiveHostEnvironment('4d.core', byId, 'desktop')).toBe(true)
  })

  test('transitive intersection', () => {
    const byId = buildExtensionEnvironmentIndex([
      {
        id: 'a',
        environments: ['browser', 'desktop'],
        extensionDependencies: ['b'],
      },
      {
        id: 'b',
        environments: ['browser', 'desktop'],
        extensionDependencies: ['c'],
      },
      { id: 'c', environments: ['desktop'] },
    ])
    expect(resolveEffectiveEnvironments('a', byId)).toEqual(['desktop'])
  })

  test('missing dependency does not constrain environments', () => {
    const byId = buildExtensionEnvironmentIndex([
      {
        id: 'a',
        environments: ['browser', 'desktop'],
        extensionDependencies: ['missing'],
      },
    ])
    expect(resolveEffectiveEnvironments('a', byId)).toEqual(['browser', 'desktop'])
  })

  test('cycle breaks on own environments', () => {
    const byId = buildExtensionEnvironmentIndex([
      {
        id: 'a',
        environments: ['browser', 'desktop'],
        extensionDependencies: ['b'],
      },
      {
        id: 'b',
        environments: ['desktop'],
        extensionDependencies: ['a'],
      },
    ])
    expect(resolveEffectiveEnvironments('a', byId)).toEqual(['desktop'])
    expect(resolveEffectiveEnvironments('b', byId)).toEqual(['desktop'])
  })
})
