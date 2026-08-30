import { describe, expect, test } from 'bun:test'
import { resolveEditorDropZone, visibleEditorDropZone } from './editor-dnd'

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

describe('visibleEditorDropZone', () => {
  test('always shows zone for explorer file drags', () => {
    expect(
      visibleEditorDropZone({
        zone: 'center',
        groupId: 'a',
        overTabBar: false,
      })
    ).toBe('center')
    expect(
      visibleEditorDropZone({
        zone: 'right',
        groupId: 'a',
        overTabBar: true,
      })
    ).toBe('right')
  })

  test('hides overlay while reordering tabs in the source group', () => {
    expect(
      visibleEditorDropZone({
        zone: 'center',
        groupId: 'a',
        sourceGroupId: 'a',
        overTabBar: true,
      })
    ).toBeNull()
  })

  test('hides same-group center (no-op) but shows edge splits', () => {
    expect(
      visibleEditorDropZone({
        zone: 'center',
        groupId: 'a',
        sourceGroupId: 'a',
        overTabBar: false,
      })
    ).toBeNull()
    expect(
      visibleEditorDropZone({
        zone: 'right',
        groupId: 'a',
        sourceGroupId: 'a',
        overTabBar: false,
      })
    ).toBe('right')
  })

  test('highlights a different target group', () => {
    expect(
      visibleEditorDropZone({
        zone: 'center',
        groupId: 'b',
        sourceGroupId: 'a',
        overTabBar: false,
      })
    ).toBe('center')
    expect(
      visibleEditorDropZone({
        zone: 'center',
        groupId: 'b',
        sourceGroupId: 'a',
        overTabBar: true,
      })
    ).toBe('center')
  })
})
