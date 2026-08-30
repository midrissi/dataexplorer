import { describe, expect, it } from 'bun:test'
import { blameDecorations, blameLineAt, formatBlameInlineText } from './blame-inline'
import type { GitBlameLine } from './git-types'

const sample: GitBlameLine = {
  hash: 'd55d67dabcdef0123456789abcdef012345678',
  author: 'Mohamed IDRISSI',
  authorTime: Math.floor(Date.parse('2026-07-25T11:08:00Z') / 1000),
  summary: 'chore: init the dataexplorer project',
  line: 20,
}

describe('blame-inline', () => {
  it('finds blame for a line', () => {
    expect(blameLineAt([sample], 20)).toEqual(sample)
    expect(blameLineAt([sample], 1)).toBeNull()
  })

  it('formats compact truncated inline ghost text', () => {
    const text = formatBlameInlineText(sample, Date.parse('2026-08-25T11:08:00Z'))
    expect(text).toContain('Mohamed IDRISSI')
    expect(text).toMatch(/ago|Jul|2026|Aug/)
    expect(text.length).toBeLessThanOrEqual(52)
  })

  it('truncates long commit summaries but keeps author', () => {
    const long: GitBlameLine = {
      ...sample,
      summary:
        'feat(dataexplorer): add blob field support in catalog and update justATest function',
    }
    const text = formatBlameInlineText(long, Date.parse('2026-08-25T11:08:00Z'))
    expect(text).toContain('Mohamed IDRISSI')
    expect(text).toContain('…')
    expect(text.length).toBeLessThanOrEqual(52)
  })

  it('creates a full-line after decoration for ghost text', () => {
    const [afterDec] = blameDecorations(sample, 20, { endColumn: 42 })
    expect(afterDec?.range.startColumn).toBe(1)
    expect(afterDec?.range.endColumn).toBe(42)
    expect(afterDec?.options.after?.inlineClassName).toBe('ide-git-blame-inline')
    expect(afterDec?.options.after?.content).toContain('chore: init')
    expect(afterDec?.options).not.toHaveProperty('hoverMessage')
  })
})
