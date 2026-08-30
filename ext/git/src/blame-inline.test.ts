import { describe, expect, it } from 'bun:test'
import {
  blameDecorations,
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

  it('formats hover markdown with stats, remotes, and copy', () => {
    const md = formatBlameHoverMarkdown(sample, {
      now: Date.parse('2026-08-25T11:08:00Z'),
      stats: { filesChanged: 3, insertions: 40, deletions: 2 },
      links: [
        {
          provider: 'github',
          providerLabel: 'GitHub',
          repoLabel: 'org/repo',
          url: 'https://github.com/org/repo/commit/d55d67d',
          remoteName: 'origin',
        },
      ],
    })
    expect(md).toContain('**Mohamed IDRISSI**')
    expect(md).toContain('`d55d67d`')
    expect(md).toContain('+40 −2 · 3 files')
    expect(md).toContain('Copy SHA')
    expect(md).toContain('https://github.com/org/repo/commit/d55d67d')
  })

  it('splits after (full line) and hover (EOL) decorations', () => {
    const [afterDec, hoverDec] = blameDecorations(sample, 20, { endColumn: 42 })
    expect(afterDec?.range.startColumn).toBe(1)
    expect(afterDec?.range.endColumn).toBe(42)
    expect(afterDec?.options.after?.inlineClassName).toBe('ide-git-blame-inline')
    expect(afterDec?.options.after?.content).toContain('chore: init')
    expect(afterDec?.options.hoverMessage).toBeUndefined()
    expect(hoverDec?.range.startColumn).toBe(42)
    expect(hoverDec?.range.endColumn).toBe(42)
    expect(hoverDec?.options.hoverMessage?.isTrusted).toBe(true)
    expect(hoverDec?.options.after).toBeUndefined()
  })
})
