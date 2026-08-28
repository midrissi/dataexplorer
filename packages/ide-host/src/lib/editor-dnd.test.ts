import { describe, expect, test } from 'bun:test'
import { resolveEditorDropZone } from './editor-dnd'

describe('resolveEditorDropZone', () => {
  const rect = { left: 0, top: 0, width: 200, height: 200 } as DOMRect

  test('returns center when split is not allowed or forced', () => {
    expect(resolveEditorDropZone(10, 100, rect, false)).toBe('center')
    expect(resolveEditorDropZone(10, 100, rect, true, { forceCenter: true })).toBe('center')
    expect(resolveEditorDropZone(100, 100, rect, true)).toBe('center')
  })

  test('maps nearest edge to left/right/top/bottom', () => {
    expect(resolveEditorDropZone(10, 100, rect, true)).toBe('left')
    expect(resolveEditorDropZone(190, 100, rect, true)).toBe('right')
    expect(resolveEditorDropZone(100, 10, rect, true)).toBe('top')
    expect(resolveEditorDropZone(100, 190, rect, true)).toBe('bottom')
  })
})
