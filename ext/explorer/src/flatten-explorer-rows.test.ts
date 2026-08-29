import { describe, expect, it } from 'bun:test'
import type { ProjectTreeNode } from '@4d/ide-extension-api'
import { findExplorerFlatRowIndex, flattenVisibleExplorerRows } from './flatten-explorer-rows'

function dir(
  id: string,
  name: string,
  path: string,
  children: ProjectTreeNode[] = []
): ProjectTreeNode {
  return { id, name, path, kind: 'directory', children }
}

function file(id: string, name: string, path: string): ProjectTreeNode {
  return { id, name, path, kind: 'file' }
}

describe('flattenVisibleExplorerRows', () => {
  const tree: ProjectTreeNode[] = [
    dir('Sources', 'Sources', '/p/Sources', [
      dir('Sources/Methods', 'Methods', '/p/Sources/Methods', [
        file('Sources/Methods/A.4dm', 'A.4dm', '/p/Sources/Methods/A.4dm'),
        file('Sources/Methods/B.4dm', 'B.4dm', '/p/Sources/Methods/B.4dm'),
      ]),
      dir('Sources/Classes', 'Classes', '/p/Sources/Classes', [
        file('Sources/Classes/C.4dm', 'C.4dm', '/p/Sources/Classes/C.4dm'),
      ]),
    ]),
  ]

  it('shows only root when nothing is expanded', () => {
    const rows = flattenVisibleExplorerRows(tree, [], null)
    expect(rows.map((r) => (r.type === 'node' ? r.node.id : r.key))).toEqual(['Sources'])
  })

  it('includes children of expanded folders', () => {
    const rows = flattenVisibleExplorerRows(tree, ['Sources', 'Sources/Methods'], null)
    expect(rows.filter((r) => r.type === 'node').map((r) => r.node.id)).toEqual([
      'Sources',
      'Sources/Methods',
      'Sources/Methods/A.4dm',
      'Sources/Methods/B.4dm',
      'Sources/Classes',
    ])
  })

  it('inserts inline create row under parent', () => {
    const rows = flattenVisibleExplorerRows(tree, ['Sources', 'Sources/Methods'], {
      type: 'create',
      parentPath: '/p/Sources/Methods',
      kind: 'method',
    })
    const keys = rows.map((r) => r.key)
    expect(keys).toContain('create:/p/Sources/Methods')
    const createIdx = keys.indexOf('create:/p/Sources/Methods')
    const methodsIdx = keys.indexOf('node:Sources/Methods')
    expect(createIdx).toBe(methodsIdx + 1)
  })

  it('finds row index for reveal', () => {
    const rows = flattenVisibleExplorerRows(tree, ['Sources', 'Sources/Methods'], null)
    expect(findExplorerFlatRowIndex(rows, 'Sources/Methods/B.4dm')).toBe(3)
  })
})
