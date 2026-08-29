import { describe, expect, test } from 'bun:test'
import { formatGitArgsForLog, truncateGitStream } from './git-output-format'

describe('git-output-format', () => {
  test('formatGitArgsForLog quotes shell-sensitive args', () => {
    expect(formatGitArgsForLog(['commit', '-m', 'hello world'])).toBe('commit -m "hello world"')
  })

  test('truncateGitStream leaves short text alone', () => {
    expect(truncateGitStream('ok')).toBe('ok')
  })

  test('truncateGitStream truncates long text', () => {
    const long = 'x'.repeat(70_000)
    const out = truncateGitStream(long, 64_000)
    expect(out.startsWith('x'.repeat(64_000))).toBe(true)
    expect(out).toContain('truncated')
  })
})
