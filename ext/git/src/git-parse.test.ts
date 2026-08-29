import { describe, expect, it } from 'bun:test'
import { categorizeChanges, parseCommitLog, parsePorcelainV2, parseStashList } from './git-parse'

describe('parsePorcelainV2', () => {
  it('parses branch and modified files', () => {
    const output = [
      '# branch.head main',
      '# branch.upstream origin/main',
      '# branch.ab +1 -2',
      '1 M. N... 100644 100644 100644 abc def README.md',
      '1 .M N... 100644 100644 100644 abc def src/a.ts',
      '? untracked.txt',
    ].join('\n')
    const parsed = parsePorcelainV2(output)
    expect(parsed.branch).toBe('main')
    expect(parsed.upstream).toBe('origin/main')
    expect(parsed.ahead).toBe(1)
    expect(parsed.behind).toBe(2)
    const { staged, working, untracked } = categorizeChanges(parsed.changes)
    expect(staged.map((c) => c.path)).toEqual(['README.md'])
    expect(working.map((c) => c.path)).toEqual(['src/a.ts'])
    expect(untracked.map((c) => c.path)).toEqual(['untracked.txt'])
  })
})

describe('parseCommitLog', () => {
  it('parses record format', () => {
    const line = [
      'abc123',
      'parent1',
      'Ada',
      'ada@ex.com',
      '2024-01-01T00:00:00Z',
      'Hello',
      'Body',
    ].join('\x1f')
    const [commit] = parseCommitLog(line)
    expect(commit.hash).toBe('abc123')
    expect(commit.subject).toBe('Hello')
    expect(commit.body).toBe('Body')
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
