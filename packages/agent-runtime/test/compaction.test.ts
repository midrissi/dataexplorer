import { describe, expect, test } from 'bun:test'
import { compactHistory, formatHistoryForPrompt, splitForCompaction } from '../src/compaction'
import type { HistoryTurn } from '../src/types'

function turns(...items: Array<[HistoryTurn['role'], string]>): HistoryTurn[] {
  return items.map(([role, text]) => ({ role, text }))
}

describe('compaction', () => {
  test('keeps recent user turns verbatim', () => {
    const history = turns(
      ['user', 'old question'],
      ['assistant', 'old answer'],
      ['user', 'recent one'],
      ['assistant', 'answer one'],
      ['user', 'recent two'],
      ['assistant', 'answer two']
    )
    const { older, recent } = splitForCompaction(history, {
      keepRecentUserTurns: 2,
      summaryBudgetTokens: 1500,
    })
    expect(older.map((t) => t.text)).toEqual(['old question', 'old answer'])
    expect(recent[0]?.text).toBe('recent one')
  })

  test('preserves errors and decisions in summary', () => {
    const history = turns(
      ['user', 'please fix auth'],
      ['assistant', 'I decided to use JWT instead of sessions'],
      ['tool', 'write failed: validation error invalid schema'],
      ['user', 'try again'],
      ['assistant', 'retrying'],
      ['user', 'status?'],
      ['assistant', 'still working']
    )
    const compacted = compactHistory(history, {
      keepRecentUserTurns: 2,
      summaryBudgetTokens: 1500,
    })
    const summary = compacted.find((t) => t.role === 'system')
    expect(summary?.text).toContain('decided')
    expect(summary?.text).toMatch(/error|failed|invalid/i)
  })

  test('formatHistoryForPrompt labels roles', () => {
    const text = formatHistoryForPrompt(
      turns(['user', 'hi'], ['assistant', 'hello'], ['tool', 'read done'])
    )
    expect(text).toContain('User: hi')
    expect(text).toContain('Assistant: hello')
    expect(text).toContain('Tool: read done')
  })
})
