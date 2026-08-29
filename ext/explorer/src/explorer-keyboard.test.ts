import { describe, expect, it } from 'bun:test'
import {
  findAdjacentNodeIndex,
  findFirstChildNodeIndex,
  findFirstNodeIndex,
  findLastNodeIndex,
  findNodeIndexBySteps,
  findParentNodeIndex,
  matchExplorerTypeahead,
  reconcileExplorerFocusIndex,
} from './explorer-keyboard'
import type { ExplorerFlatRow } from './flatten-explorer-rows'

function nodeRow(
  path: string,
  depth: number,
  kind: 'file' | 'directory' = 'file'
): ExplorerFlatRow {
  return {
    type: 'node',
    key: path,
    depth,
    node: {
      id: path,
      name: path.split('/').pop() ?? path,
      path,
      kind,
    },
  }
}

const rows: ExplorerFlatRow[] = [
  nodeRow('/root/a', 0, 'directory'),
  nodeRow('/root/a/b', 1),
  nodeRow('/root/a/c', 1, 'directory'),
  nodeRow('/root/a/c/d', 2),
  { type: 'create', key: 'create', depth: 1, kind: 'file', parentPath: '/root/a' },
  nodeRow('/root/z', 0),
]

describe('explorer-keyboard', () => {
  it('finds adjacent node rows skipping create rows', () => {
    expect(findFirstNodeIndex(rows)).toBe(0)
    expect(findLastNodeIndex(rows)).toBe(5)
    expect(findAdjacentNodeIndex(rows, 3, 1)).toBe(5)
    expect(findAdjacentNodeIndex(rows, 5, -1)).toBe(3)
  })

  it('jumps by steps for page navigation', () => {
    expect(findNodeIndexBySteps(rows, 0, 2)).toBe(2)
    expect(findNodeIndexBySteps(rows, 5, -10)).toBe(0)
  })

  it('resolves parent and first child', () => {
    expect(findParentNodeIndex(rows, 3)).toBe(2)
    expect(findFirstChildNodeIndex(rows, 0)).toBe(1)
    expect(findFirstChildNodeIndex(rows, 5)).toBeNull()
  })

  it('reconciles focus after row list changes', () => {
    expect(reconcileExplorerFocusIndex(rows, 4)).toBe(5)
    expect(reconcileExplorerFocusIndex(rows, null, '/root/a/c')).toBe(2)
    expect(reconcileExplorerFocusIndex([], 1)).toBeNull()
  })

  it('matches typeahead prefixes and wraps', () => {
    const label = (node: { name: string }) => node.name
    const first = matchExplorerTypeahead(rows, null, '', 0, 'c', 1000, label)
    expect(first?.index).toBe(2)
    expect(first?.query).toBe('c')

    const next = matchExplorerTypeahead(rows, 2, 'c', 1000, 'c', 1100, label)
    expect(next?.index).toBe(2)

    const reset = matchExplorerTypeahead(rows, 2, 'c', 1000, 'z', 2000, label)
    expect(reset?.index).toBe(5)
    expect(reset?.query).toBe('z')
  })
})
