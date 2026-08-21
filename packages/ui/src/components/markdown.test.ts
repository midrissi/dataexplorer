import { describe, expect, test } from 'bun:test'
import { markdownToBlocks } from './markdown'

describe('markdownToBlocks', () => {
  test('keeps mermaid fences out of HTML so they can render as diagrams', () => {
    const blocks = markdownToBlocks(`# Title

Intro.

\`\`\`mermaid
flowchart LR
  A --> B
\`\`\`

After.
`)
    expect(blocks.map((b) => b.type)).toEqual(['html', 'mermaid', 'html'])
    const mermaid = blocks.find((b) => b.type === 'mermaid')
    expect(mermaid?.type === 'mermaid' ? mermaid.source : '').toContain('flowchart LR')
    expect(blocks.some((b) => b.type === 'html' && b.html.includes('md-mermaid'))).toBe(false)
  })

  test('leaves non-mermaid fences as code', () => {
    const blocks = markdownToBlocks('```json\n{"a":1}\n```')
    expect(blocks).toHaveLength(1)
    expect(blocks[0]?.type).toBe('html')
    if (blocks[0]?.type === 'html') {
      expect(blocks[0].html).toContain('md-code-block')
      expect(blocks[0].html).toContain('json')
    }
  })
})
