import { describe, expect, test } from 'bun:test'
import {
  clearPendingEditorReveal,
  consumePendingEditorReveal,
  setPendingEditorReveal,
} from './pending-editor-reveal'

describe('pending editor reveal', () => {
  test('consume returns pending reveal and clears after microtask', async () => {
    setPendingEditorReveal('/tmp/a.4dm', 540, 1)
    expect(consumePendingEditorReveal('/tmp/a.4dm')).toEqual({ line: 540, column: 1 })
    // Still available for Strict Mode remount in the same turn
    expect(consumePendingEditorReveal('/tmp/a.4dm')).toEqual({ line: 540, column: 1 })
    await Promise.resolve()
    expect(consumePendingEditorReveal('/tmp/a.4dm')).toBeUndefined()
  })

  test('clearPendingEditorReveal removes immediately', () => {
    setPendingEditorReveal('/tmp/b.4dm', 10, 2)
    clearPendingEditorReveal('/tmp/b.4dm')
    expect(consumePendingEditorReveal('/tmp/b.4dm')).toBeUndefined()
  })
})
