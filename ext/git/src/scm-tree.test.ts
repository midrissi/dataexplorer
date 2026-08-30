import { describe, expect, it } from 'bun:test'
import type { GitChange } from './git-types'
import {
  buildScmTree,
  flattenScmTree,
  scmGlobalTreeExpandState,
  scmTreeExpandState,
  scmTreeRowKey,
} from './scm-tree'

function file(path: string, untracked = false): GitChange {
  return {
    path,
    status: untracked ? 'untracked' : 'modified',
    index: null,
    worktree: untracked ? '?' : 'M',
    staged: false,
    untracked,
    conflict: false,
  }
}

describe('buildScmTree', () => {
  it('nests files under directories', () => {
    const tree = buildScmTree([
      file('ext/git/src/a.ts'),
      file('ext/git/src/b.ts'),
      file('packages/ui/button.tsx'),
    ])
    expect(tree.map((n) => `${n.kind}:${n.kind === 'dir' ? n.name : n.name}`)).toEqual([
      'dir:ext',
      'dir:packages',
    ])
    const ext = tree[0]
    expect(ext?.kind).toBe('dir')
    if (ext?.kind !== 'dir') return
    expect(ext.fileCount).toBe(2)
    expect(ext.filePaths).toEqual(['ext/git/src/a.ts', 'ext/git/src/b.ts'])
  })

  it('puts root-level files beside folders', () => {
    const tree = buildScmTree([file('README.md'), file('src/main.ts')])
    expect(tree.map((n) => n.name)).toEqual(['src', 'README.md'])
  })
})

describe('flattenScmTree', () => {
  it('expands directories by default', () => {
    const tree = buildScmTree([file('a/b/c.ts')])
    const rows = flattenScmTree(tree)
    expect(rows.map((r) => `${r.depth}:${r.kind}:${scmTreeRowKey(r)}`)).toEqual([
      '0:dir:tree:a',
      '1:dir:tree:a/b',
      '2:file:a/b/c.ts',
    ])
  })

  it('hides children of collapsed dirs', () => {
    const tree = buildScmTree([file('a/b/c.ts'), file('a/d.ts')])
    const rows = flattenScmTree(tree, { collapsedDirs: new Set(['a']) })
    expect(rows).toHaveLength(1)
    expect(rows[0]?.kind).toBe('dir')
  })
})

describe('scmTreeExpandState', () => {
  it('reports expanded, collapsed, and mixed', () => {
    const dirs = ['a', 'a/b', 'c']
    expect(scmTreeExpandState(dirs, new Set())).toBe('expanded')
    expect(scmTreeExpandState(dirs, new Set(dirs))).toBe('collapsed')
    expect(scmTreeExpandState(dirs, new Set(['a']))).toBe('mixed')
  })
})

describe('scmGlobalTreeExpandState', () => {
  it('aggregates across sections', () => {
    expect(
      scmGlobalTreeExpandState([
        { dirPaths: ['a'], collapsedDirs: new Set() },
        { dirPaths: ['b'], collapsedDirs: new Set() },
      ])
    ).toBe('expanded')
    expect(
      scmGlobalTreeExpandState([
        { dirPaths: ['a'], collapsedDirs: new Set(['a']) },
        { dirPaths: ['b'], collapsedDirs: new Set(['b']) },
      ])
    ).toBe('collapsed')
    expect(
      scmGlobalTreeExpandState([
        { dirPaths: ['a'], collapsedDirs: new Set(['a']) },
        { dirPaths: ['b'], collapsedDirs: new Set() },
      ])
    ).toBe('mixed')
  })
})
