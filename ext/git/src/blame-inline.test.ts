import { describe, expect, it } from 'bun:test'
import {
  blameDecoration,
  blameLineAt,
  formatBlameHoverMarkdown,
  formatBlameInlineText,
} from './blame-inline'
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

  it('formats inline ghost text', () => {
    const text = formatBlameInlineText(sample, Date.parse('2026-08-25T11:08:00Z'))
    expect(text).toContain('chore: init the dataexplorer project')
    expect(text).toContain('Mohamed IDRISSI')
    expect(text).toMatch(/Jul|2026/)
  })

  it('formats hover markdown with optional web link', () => {
    const md = formatBlameHoverMarkdown(
      sample,
      'https://github.com/org/repo/commit/d55d67d',
      Date.parse('2026-08-25T11:08:00Z')
    )
    expect(md).toContain('**Mohamed IDRISSI**')
    expect(md).toContain('`d55d67d`')
    expect(md).toContain('[Open commit]')
  })

  it('builds a Monaco after decoration', () => {
    const decoration = blameDecoration(sample, 20)
    expect(decoration.range.startLineNumber).toBe(20)
    expect(decoration.options.after.inlineClassName).toBe('ide-git-blame-inline')
    expect(decoration.options.after.content).toContain('chore: init')
  })
})
