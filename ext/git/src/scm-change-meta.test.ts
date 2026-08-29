import { describe, expect, test } from 'bun:test'
import {
  scmStatusBadgeClass,
  scmStatusKind,
  scmStatusLetter,
  splitRepoPath,
} from './scm-change-meta'
import type { GitChange } from './git-types'

function change(partial: Partial<GitChange> & Pick<GitChange, 'path' | 'status'>): GitChange {
  return {
    index: null,
    worktree: 'M',
    staged: false,
    untracked: false,
    conflict: false,
    ...partial,
  }
}

describe('scm-change-meta', () => {
  test('classifies status letters', () => {
    expect(scmStatusLetter(change({ path: 'a', status: 'modified' }))).toBe('M')
    expect(scmStatusLetter(change({ path: 'a', status: 'added' }))).toBe('A')
    expect(
      scmStatusLetter(change({ path: 'a', status: 'untracked', untracked: true }))
    ).toBe('U')
    expect(scmStatusLetter(change({ path: 'a', status: 'unmerged', conflict: true }))).toBe(
      'C'
    )
  })

  test('badge classes use soft semantic surfaces', () => {
    expect(scmStatusBadgeClass('modified')).toContain('text-warning')
    expect(scmStatusBadgeClass('added')).toContain('text-success')
    expect(scmStatusBadgeClass('conflict')).toContain('text-destructive')
  })

  test('splits repo-relative paths', () => {
    expect(splitRepoPath('apps/ide/src/App.tsx')).toEqual({
      dir: 'apps/ide/src',
      name: 'App.tsx',
    })
    expect(splitRepoPath('README.md')).toEqual({ dir: '', name: 'README.md' })
  })

  test('kind prefers conflict over other flags', () => {
    expect(
      scmStatusKind(
        change({ path: 'a', status: 'modified', conflict: true, untracked: true })
      )
    ).toBe('conflict')
  })
})
