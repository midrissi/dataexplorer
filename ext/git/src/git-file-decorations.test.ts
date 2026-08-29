import { describe, expect, it } from 'bun:test'
import { buildDecorationMap } from './git-file-decorations'
import { EMPTY_STATUS, type GitStatusSnapshot } from './git-types'

describe('buildDecorationMap', () => {
  it('maps repo paths into the project tree and rolls up folders', () => {
    const status: GitStatusSnapshot = {
      ...EMPTY_STATUS,
      repoRoot: '/repo',
      dirty: true,
      changes: [
        {
          path: 'apps/base/Project/Notes/a.ts',
          status: 'modified',
          index: null,
          worktree: 'M',
          staged: false,
          untracked: false,
          conflict: false,
        },
      ],
      untracked: [
        {
          path: 'apps/base/Project/Notes/new.md',
          status: 'untracked',
          index: null,
          worktree: '?',
          staged: false,
          untracked: true,
          conflict: false,
        },
      ],
    }
    const map = buildDecorationMap(status, '/repo/apps/base')
    expect(map.get('Project/Notes/a.ts')?.badge).toBe('M')
    expect(map.get('Project/Notes/a.ts')?.color).toBe('modified')
    expect(map.get('Project/Notes/new.md')?.badge).toBe('U')
    expect(map.get('Project/Notes')?.propagated).toBe(true)
    expect(map.get('Project')?.propagated).toBe(true)
    expect(map.get('Project/Notes')?.color).toBe('modified')
  })

  it('decorates Resources and WebFolder paths at the package root', () => {
    const status: GitStatusSnapshot = {
      ...EMPTY_STATUS,
      repoRoot: '/repo',
      dirty: true,
      changes: [
        {
          path: 'apps/base/Resources/logo.png',
          status: 'modified',
          index: null,
          worktree: 'M',
          staged: false,
          untracked: false,
          conflict: false,
        },
      ],
      untracked: [
        {
          path: 'apps/base/WebFolder/index.html',
          status: 'untracked',
          index: null,
          worktree: '?',
          staged: false,
          untracked: true,
          conflict: false,
        },
      ],
    }
    const map = buildDecorationMap(status, '/repo/apps/base')
    expect(map.get('Resources/logo.png')?.badge).toBe('M')
    expect(map.get('Resources')?.propagated).toBe(true)
    expect(map.get('WebFolder/index.html')?.badge).toBe('U')
    expect(map.get('WebFolder')?.propagated).toBe(true)
  })
})
