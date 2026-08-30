import { describe, expect, it } from 'bun:test'
import {
  categorizeChanges,
  parseCommitLog,
  parseCommitNameStatus,
  parsePorcelainV2,
  parseShortstat,
  parseStashList,
} from './git-parse'

describe('parsePorcelainV2', () => {
  it('parses branch and modified files', () => {
    const output = [
      '# branch.oid abcdef0123456789abcdef0123456789abcdef01',
      '# branch.head main',
      '# branch.upstream origin/main',
      '# branch.ab +1 -2',
      '1 M. N... 100644 100644 100644 abc def README.md',
      '1 .M N... 100644 100644 100644 abc def src/a.ts',
      '? untracked.txt',
    ].join('\n')
    const parsed = parsePorcelainV2(output)
    expect(parsed.headOid).toBe('abcdef0123456789abcdef0123456789abcdef01')
    expect(parsed.branch).toBe('main')
    expect(parsed.upstream).toBe('origin/main')
    expect(parsed.ahead).toBe(1)
    expect(parsed.behind).toBe(2)
    const { staged, working, untracked } = categorizeChanges(parsed.changes)
    expect(staged.map((c) => c.path)).toEqual(['README.md'])
    expect(working.map((c) => c.path)).toEqual(['src/a.ts'])
    expect(untracked.map((c) => c.path)).toEqual(['untracked.txt'])
  })

  it('normalizes untracked directory paths to files-friendly form', () => {
    const parsed = parsePorcelainV2('? apps/base/Project/Notes/\n')
    expect(parsed.changes[0]?.path).toBe('apps/base/Project/Notes')
  })
})

describe('parseCommitLog', () => {
  it('parses record format', () => {
    const line = [
      'abc1234',
      'parent1',
      'Ada',
      'ada@ex.com',
      '2024-01-01T00:00:00Z',
      'Hello',
      'Body',
    ].join('\x1f')
    const [commit] = parseCommitLog(line)
    expect(commit.hash).toBe('abc1234')
    expect(commit.subject).toBe('Hello')
    expect(commit.body).toBe('Body')
  })

  it('keeps multiline bodies as one commit', () => {
    const a = [
      'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
      'Ada',
      'ada@ex.com',
      '2024-01-01T00:00:00Z',
      'feat: subject',
      '- Error handling\n- Update docs\n\nThese fixes land together',
    ].join('\x1f')
    const b = [
      'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
      '',
      'Ada',
      'ada@ex.com',
      '2024-01-02T00:00:00Z',
      'chore: next',
      '',
    ].join('\x1f')
    const commits = parseCommitLog(`${a}\x1e${b}\x1e`)
    expect(commits).toHaveLength(2)
    expect(commits[0]?.subject).toBe('feat: subject')
    expect(commits[0]?.body).toContain('- Error handling')
    expect(commits[0]?.body).toContain('These fixes land together')
    expect(commits[1]?.subject).toBe('chore: next')
  })
})

describe('parseCommitNameStatus', () => {
  it('parses status letters and renames', () => {
    const files = parseCommitNameStatus(
      ['M\tapps/ide/package.json', 'A\text/git/src/a.ts', 'R100\told.ts\tnew.ts'].join('\n')
    )
    expect(files).toHaveLength(3)
    expect(files[0]).toMatchObject({ path: 'apps/ide/package.json', statusLetter: 'M' })
    expect(files[1]).toMatchObject({ path: 'ext/git/src/a.ts', status: 'added' })
    expect(files[2]).toMatchObject({
      path: 'new.ts',
      origPath: 'old.ts',
      status: 'renamed',
      statusLetter: 'R',
    })
  })
})

describe('parseShortstat', () => {
  it('parses insertions and deletions', () => {
    expect(parseShortstat(' 3 files changed, 40 insertions(+), 12 deletions(-)\n')).toEqual({
      filesChanged: 3,
      insertions: 40,
      deletions: 12,
    })
  })

  it('handles insertions-only', () => {
    expect(parseShortstat(' 1 file changed, 1 insertion(+)\n')).toEqual({
      filesChanged: 1,
      insertions: 1,
      deletions: 0,
    })
  })
})

describe('parseStashList', () => {
  it('parses stash entries', () => {
    const list = parseStashList('stash@{0}: WIP on main: abc Message\nstash@{1}: On main: older')
    expect(list).toHaveLength(2)
    expect(list[0].index).toBe(0)
    expect(list[0].message).toBe('WIP on main: abc Message')
  })
})
