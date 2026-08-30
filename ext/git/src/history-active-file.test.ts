import { describe, expect, it } from 'bun:test'
import { basenamePath, resolveActiveGitFilePath } from './history-active-file'

describe('resolveActiveGitFilePath', () => {
  const root = '/proj'

  it('returns repo-relative path for workspace files', () => {
    expect(resolveActiveGitFilePath('/proj/ext/git/src/a.ts', root, null)).toBe('ext/git/src/a.ts')
  })

  it('ignores paths outside the repo and .git internals', () => {
    expect(resolveActiveGitFilePath('/other/a.ts', root, null)).toBeNull()
    expect(resolveActiveGitFilePath('/proj/.git/config', root, null)).toBeNull()
    expect(resolveActiveGitFilePath(null, root, null)).toBeNull()
  })

  it('reads path from virtual git diff documents', () => {
    const ctx = {
      documents: {
        get: () => ({
          content: JSON.stringify({ path: 'packages/ui/src/x.ts', kind: 'commit' }),
        }),
      },
    }
    expect(
      resolveActiveGitFilePath('/proj/.git/4d-ide-diffs/commit-x.json', root, ctx as never)
    ).toBe('packages/ui/src/x.ts')
  })
})

describe('basenamePath', () => {
  it('returns the last segment', () => {
    expect(basenamePath('a/b/c.ts')).toBe('c.ts')
  })
})
