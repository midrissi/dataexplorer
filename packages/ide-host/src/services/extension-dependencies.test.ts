import { describe, expect, test } from 'bun:test'
import {
  collectDependentsToDisable,
  collectDepsToEnable,
  findDependents,
  isDependencySatisfied,
  topoSortExtensions,
  type ExtensionDepNode,
} from './extension-dependencies'

function node(
  id: string,
  opts: Partial<ExtensionDepNode> = {}
): ExtensionDepNode {
  return {
    id,
    hostSupported: true,
    enabled: true,
    ...opts,
  }
}

describe('isDependencySatisfied', () => {
  test('missing dep', () => {
    expect(isDependencySatisfied(undefined, 'a')).toBe('missing')
  })

  test('soft-skip unsupported host', () => {
    expect(isDependencySatisfied(node('lsp', { hostSupported: false }), 'core')).toBe(
      'soft-skip'
    )
  })

  test('disabled host-supported dep', () => {
    expect(isDependencySatisfied(node('lsp', { enabled: false }), 'core')).toBe('disabled')
  })

  test('enabled host-supported dep', () => {
    expect(isDependencySatisfied(node('lsp'), 'core')).toBe('ok')
  })
})

describe('topoSortExtensions', () => {
  test('preserves order when no edges', () => {
    const nodes = [node('a'), node('b'), node('c')]
    const result = topoSortExtensions(nodes)
    expect(result.order.map((n) => n.id)).toEqual(['a', 'b', 'c'])
    expect(result.cycleIds).toEqual([])
    expect(result.blockedIds).toEqual([])
  })

  test('orders dependency before dependent', () => {
    const nodes = [
      node('core', { extensionDependencies: ['lsp'] }),
      node('lsp'),
      node('explorer'),
    ]
    const result = topoSortExtensions(nodes)
    expect(result.order.map((n) => n.id)).toEqual(['lsp', 'core', 'explorer'])
  })

  test('soft-skips unsupported dep and still activates dependent', () => {
    const nodes = [
      node('core', { extensionDependencies: ['lsp'] }),
      node('lsp', { hostSupported: false, enabled: false }),
    ]
    const result = topoSortExtensions(nodes)
    expect(result.order.map((n) => n.id)).toEqual(['core'])
    expect(result.blockedIds).toEqual([])
  })

  test('blocks dependent when host-supported dep is disabled', () => {
    const nodes = [
      node('core', { extensionDependencies: ['lsp'] }),
      node('lsp', { enabled: false }),
    ]
    const result = topoSortExtensions(nodes)
    expect(result.order.map((n) => n.id)).toEqual([])
    expect(result.blockedIds).toEqual(['core'])
  })

  test('detects cycles', () => {
    const nodes = [
      node('a', { extensionDependencies: ['b'] }),
      node('b', { extensionDependencies: ['a'] }),
    ]
    const result = topoSortExtensions(nodes)
    expect(result.order).toEqual([])
    expect(result.cycleIds.sort()).toEqual(['a', 'b'])
  })
})

describe('collectDepsToEnable / collectDependentsToDisable', () => {
  test('enabling core enables disabled lsp', () => {
    const nodes = [
      node('core', { extensionDependencies: ['lsp'], enabled: false }),
      node('lsp', { enabled: false }),
    ]
    expect(collectDepsToEnable(nodes, 'core')).toEqual(['lsp'])
  })

  test('enabling skips unsupported deps', () => {
    const nodes = [
      node('core', { extensionDependencies: ['lsp'], enabled: false }),
      node('lsp', { hostSupported: false, enabled: false }),
    ]
    expect(collectDepsToEnable(nodes, 'core')).toEqual([])
  })

  test('disabling lsp collects enabled dependents', () => {
    const nodes = [
      node('core', { extensionDependencies: ['lsp'] }),
      node('method', { extensionDependencies: ['lsp'] }),
      node('lsp'),
      node('explorer'),
    ]
    expect(collectDependentsToDisable(nodes, 'lsp').sort()).toEqual(['core', 'method'])
  })

  test('findDependents', () => {
    const nodes = [
      node('core', { extensionDependencies: ['lsp'] }),
      node('lsp'),
    ]
    expect(findDependents(nodes, 'lsp')).toEqual(['core'])
  })
})
