import { describe, expect, it } from 'bun:test'
import {
  EMPTY_EXPLORER_SELECTION,
  pruneExplorerSelection,
  rangeExplorerSelection,
  replaceExplorerSelection,
  selectionHas,
  toggleExplorerSelection,
  topLevelExplorerPaths,
} from './explorer-selection'
import type { ExplorerFlatRow } from './flatten-explorer-rows'

function nodeRow(path: string, kind: 'file' | 'directory' = 'file'): ExplorerFlatRow {
  return {
    type: 'node',
    key: path,
    depth: 0,
    node: {
      id: path,
      name: path.split('/').pop() ?? path,
      path,
      kind,
    },
  }
}

describe('explorer-selection', () => {
  it('replaceExplorerSelection sets a single primary item', () => {
    const next = replaceExplorerSelection({ path: '/a', kind: 'file' }, 2)
    expect(next.items).toEqual([{ path: '/a', kind: 'file' }])
    expect(next.primaryPath).toBe('/a')
    expect(next.anchorIndex).toBe(2)
  })

  it('toggleExplorerSelection adds and removes items', () => {
    const a = replaceExplorerSelection({ path: '/a', kind: 'file' }, 0)
    const withB = toggleExplorerSelection(a, { path: '/b', kind: 'file' }, 1)
    expect(withB.items.map((item) => item.path)).toEqual(['/a', '/b'])
    expect(withB.primaryPath).toBe('/b')
    expect(selectionHas(withB, '/a')).toBe(true)

    const withoutA = toggleExplorerSelection(withB, { path: '/a', kind: 'file' }, 0)
    expect(withoutA.items.map((item) => item.path)).toEqual(['/b'])
    expect(withoutA.primaryPath).toBe('/b')
  })

  it('rangeExplorerSelection selects contiguous visible node rows', () => {
    const rows: ExplorerFlatRow[] = [
      nodeRow('/a'),
      nodeRow('/b', 'directory'),
      { type: 'create', key: 'create', depth: 1, kind: 'file', parentPath: '/b' },
      nodeRow('/c'),
    ]
    const range = rangeExplorerSelection(rows, 0, 3, { path: '/c', kind: 'file' })
    expect(range.items.map((item) => item.path)).toEqual(['/a', '/b', '/c'])
    expect(range.primaryPath).toBe('/c')
    expect(range.anchorIndex).toBe(0)
  })

  it('topLevelExplorerPaths drops nested selections', () => {
    expect(topLevelExplorerPaths(['/a', '/a/b', '/a/b/c', '/x'])).toEqual(['/a', '/x'])
  })

  it('pruneExplorerSelection drops missing paths', () => {
    const selection = {
      items: [
        { path: '/a', kind: 'file' as const },
        { path: '/gone', kind: 'file' as const },
      ],
      primaryPath: '/gone',
      anchorIndex: 1,
    }
    const pruned = pruneExplorerSelection(selection, (path) => path === '/a')
    expect(pruned.items).toEqual([{ path: '/a', kind: 'file' }])
    expect(pruned.primaryPath).toBe('/a')
    expect(pruneExplorerSelection(selection, () => false)).toEqual(EMPTY_EXPLORER_SELECTION)
  })
})
