import { describe, expect, it } from 'bun:test'
import type { GitChange } from './git-types'
import {
  buildScmListItems,
  pageScmListItems,
  scmItemActionPaths,
  scmItemKey,
} from './scm-list-items'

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

describe('buildScmListItems', () => {
  it('lists small untracked trees as files', () => {
    const items = buildScmListItems([file('apps/base/Project/Notes/Daylane.4dnotes', true)], {
      collapseMin: 50,
    })
    expect(items).toEqual([
      {
        kind: 'file',
        change: expect.objectContaining({ path: 'apps/base/Project/Notes/Daylane.4dnotes' }),
      },
    ])
  })

  it('collapses large untracked directories', () => {
    const changes = Array.from({ length: 60 }, (_, i) =>
      file(`node_modules/pkg/file-${i}.js`, true)
    )
    const items = buildScmListItems(changes, { collapseMin: 50 })
    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({ kind: 'folder', path: 'node_modules', count: 60 })
  })

  it('expands a collapsed directory when listed in expandedDirs', () => {
    const changes = Array.from({ length: 60 }, (_, i) => file(`vendor/lib/file-${i}.js`, true))
    const items = buildScmListItems(changes, {
      collapseMin: 50,
      expandedDirs: new Set(['vendor']),
    })
    expect(items.every((item) => item.kind === 'file')).toBe(true)
    expect(items).toHaveLength(60)
  })

  it('expandAll disables collapsing', () => {
    const changes = Array.from({ length: 60 }, (_, i) => file(`tmp/a-${i}.txt`, true))
    const items = buildScmListItems(changes, { collapseMin: 50, expandAll: true })
    expect(items).toHaveLength(60)
  })

  it('keeps tracked files outside collapse', () => {
    const changes = [
      file('src/a.ts'),
      ...Array.from({ length: 55 }, (_, i) => file(`build/out-${i}.js`, true)),
    ]
    const items = buildScmListItems(changes, { collapseMin: 50 })
    expect(items[0]).toMatchObject({ kind: 'file', change: { path: 'src/a.ts' } })
    expect(items[1]).toMatchObject({ kind: 'folder', path: 'build', count: 55 })
  })
})

describe('pageScmListItems', () => {
  it('limits rows and counts hidden files', () => {
    const items = buildScmListItems(
      Array.from({ length: 10 }, (_, i) => file(`f-${i}.ts`)),
      { collapseMin: 50 }
    )
    const page = pageScmListItems(items, 3)
    expect(page.visible).toHaveLength(3)
    expect(page.hiddenFileCount).toBe(7)
  })
})

describe('scmItem helpers', () => {
  it('maps folder actions to children', () => {
    const children = [file('d/a', true), file('d/b', true)]
    const item = { kind: 'folder' as const, path: 'd', count: 2, children }
    expect(scmItemActionPaths(item)).toEqual(['d/a', 'd/b'])
    expect(scmItemKey(item)).toBe('dir:d')
  })
})
