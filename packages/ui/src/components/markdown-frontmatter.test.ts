import { describe, expect, test } from 'bun:test'
import {
  flattenFrontmatter,
  frontmatterDescription,
  frontmatterTitle,
  groupFrontmatterRows,
  parseMarkdownFrontmatter,
} from './markdown-frontmatter'

const SAMPLE = `---
name: reversa
description: Ponto de entrada principal do Reversa.
license: MIT
compatibility: Claude Code, Codex, Cursor
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  role: orchestrator
tags:
  - skill
  - orchestrator
---

# Hello

Body text.
`

describe('parseMarkdownFrontmatter', () => {
  test('returns body unchanged when no frontmatter', () => {
    const result = parseMarkdownFrontmatter('# Hi\n\nThere')
    expect(result.data).toBeNull()
    expect(result.raw).toBeNull()
    expect(result.body).toBe('# Hi\n\nThere')
  })

  test('parses nested maps, quotes, and lists', () => {
    const result = parseMarkdownFrontmatter(SAMPLE)
    expect(result.data).toEqual({
      name: 'reversa',
      description: 'Ponto de entrada principal do Reversa.',
      license: 'MIT',
      compatibility: 'Claude Code, Codex, Cursor',
      metadata: {
        author: 'sandeco',
        version: '1.0.0',
        framework: 'reversa',
        role: 'orchestrator',
      },
      tags: ['skill', 'orchestrator'],
    })
    expect(result.body.startsWith('# Hello')).toBe(true)
    expect(result.body).toContain('Body text.')
  })

  test('title and description helpers', () => {
    const { data } = parseMarkdownFrontmatter(SAMPLE)
    if (!data) throw new Error('expected frontmatter data')
    expect(frontmatterTitle(data)).toBe('reversa')
    expect(frontmatterDescription(data)).toContain('Ponto de entrada')
  })

  test('flatten nests with section rows', () => {
    const rows = flattenFrontmatter({
      license: 'MIT',
      metadata: { author: 'sandeco' },
    })
    expect(rows.some((row) => row.section && row.label === 'metadata')).toBe(true)
    expect(rows.some((row) => row.label === 'author' && row.value === 'sandeco')).toBe(true)
  })

  test('groupFrontmatterRows nests section children', () => {
    const rows = flattenFrontmatter({
      license: 'MIT',
      metadata: { author: 'sandeco', version: '1.0.0' },
    })
    const blocks = groupFrontmatterRows(rows)
    expect(blocks[0]).toMatchObject({ type: 'field', entry: { label: 'license' } })
    expect(blocks[1]).toMatchObject({ type: 'section', entry: { label: 'metadata' } })
    if (blocks[1]?.type !== 'section') throw new Error('expected section')
    expect(blocks[1].children).toHaveLength(2)
  })
})
