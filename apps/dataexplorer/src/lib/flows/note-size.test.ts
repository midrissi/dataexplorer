import { describe, expect, test } from 'bun:test'
import {
  estimateNoteNodeSize,
  NOTE_GUIDE_MAX_HEIGHT,
  NOTE_GUIDE_WIDTH,
  NOTE_NODE_DEFAULT_HEIGHT,
  NOTE_NODE_DEFAULT_WIDTH,
} from './note-size'

describe('estimateNoteNodeSize', () => {
  test('empty notes use the default card', () => {
    expect(estimateNoteNodeSize('')).toEqual({
      width: NOTE_NODE_DEFAULT_WIDTH,
      height: NOTE_NODE_DEFAULT_HEIGHT,
    })
  })

  test('keeps a saved size', () => {
    expect(estimateNoteNodeSize('hello', { width: 400, height: 320 })).toEqual({
      width: 400,
      height: 320,
    })
  })

  test('short notes stay on the compact card', () => {
    const size = estimateNoteNodeSize('A short sticky.')
    expect(size.width).toBe(NOTE_NODE_DEFAULT_WIDTH)
    expect(size.height).toBe(NOTE_NODE_DEFAULT_HEIGHT)
  })

  test('grows a wide tall card for long markdown and mermaid', () => {
    const size = estimateNoteNodeSize(
      `# Guide\n\n${'x'.repeat(4000)}\n\n\`\`\`mermaid\nflowchart LR\n  A --> B\n\`\`\``
    )
    expect(size.width).toBe(NOTE_GUIDE_WIDTH)
    expect(size.height).toBe(NOTE_GUIDE_MAX_HEIGHT)
  })

  test('adds extra height when mermaid is present', () => {
    const body = 'paragraph '.repeat(80)
    const plain = estimateNoteNodeSize(body)
    const withChart = estimateNoteNodeSize(
      `${body}\n\`\`\`mermaid\nflowchart LR\n  A --> B\n\`\`\``
    )
    expect(withChart.width).toBe(NOTE_GUIDE_WIDTH)
    expect(withChart.height).toBeGreaterThan(plain.height)
  })
})
