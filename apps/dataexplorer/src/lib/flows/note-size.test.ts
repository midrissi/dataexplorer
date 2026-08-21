import { describe, expect, test } from 'bun:test'
import {
  estimateNoteNodeSize,
  NOTE_NODE_DEFAULT_HEIGHT,
  NOTE_NODE_DEFAULT_WIDTH,
  NOTE_NODE_MAX_AUTO_HEIGHT,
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

  test('grows with long markdown but stays capped', () => {
    const size = estimateNoteNodeSize('x'.repeat(4000))
    expect(size.width).toBe(NOTE_NODE_DEFAULT_WIDTH)
    expect(size.height).toBe(NOTE_NODE_MAX_AUTO_HEIGHT)
  })
})
