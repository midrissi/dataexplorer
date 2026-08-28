import { describe, expect, test } from 'bun:test'
import { resolveEditorDropZone } from './editor-dnd'

describe('resolveEditorDropZone', () => {
  const rect = { left: 100, width: 200 } as DOMRect

  test('returns center when split is not allowed', () => {
    expect(resolveEditorDropZone(110, rect, false)).toBe('center')
    expect(resolveEditorDropZone(290, rect, false)).toBe('center')
  })

  test('maps edges to left/right and middle to center', () => {
    expect(resolveEditorDropZone(110, rect, true)).toBe('left')
    expect(resolveEditorDropZone(200, rect, true)).toBe('center')
    expect(resolveEditorDropZone(290, rect, true)).toBe('right')
  })
})
