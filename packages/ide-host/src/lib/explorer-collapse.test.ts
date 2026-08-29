import { describe, expect, test } from 'bun:test'
import { collapseDeepestExplorerLevel, explorerPathDepth } from './explorer-collapse'

describe('explorerPathDepth', () => {
  test('counts segments after the root folder', () => {
    expect(explorerPathDepth('Sources')).toBe(0)
    expect(explorerPathDepth('Sources/Classes')).toBe(1)
    expect(explorerPathDepth('Sources/Classes/Agency.4dm')).toBe(2)
  })
})

describe('collapseDeepestExplorerLevel', () => {
  test('returns empty when nothing is expanded', () => {
    expect(collapseDeepestExplorerLevel([])).toEqual([])
  })

  test('collapses deepest level only', () => {
    const expanded = ['Sources', 'Sources/Classes', 'Sources/Methods', 'Notes']
    expect(collapseDeepestExplorerLevel(expanded).toSorted()).toEqual(['Notes', 'Sources'])
  })

  test('clears root-level expansions on the final step', () => {
    expect(collapseDeepestExplorerLevel(['Sources', 'Notes'])).toEqual([])
  })
})
