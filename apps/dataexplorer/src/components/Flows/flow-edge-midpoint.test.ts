import { describe, expect, test } from 'bun:test'
import { flowEdgeMidpointMode } from './flow-edge-midpoint'

describe('flowEdgeMidpointMode', () => {
  test('hides the control when idle', () => {
    expect(
      flowEdgeMidpointMode({ hovered: false, paletteDragging: false, dropReady: false })
    ).toBeNull()
  })

  test('shows delete on hover', () => {
    expect(flowEdgeMidpointMode({ hovered: true, paletteDragging: false, dropReady: false })).toBe(
      'delete'
    )
  })

  test('shows insert while a palette block is dragging', () => {
    expect(flowEdgeMidpointMode({ hovered: false, paletteDragging: true, dropReady: false })).toBe(
      'insert'
    )
    expect(flowEdgeMidpointMode({ hovered: true, paletteDragging: true, dropReady: false })).toBe(
      'insert'
    )
  })

  test('keeps insert while the drop target is armed', () => {
    expect(flowEdgeMidpointMode({ hovered: false, paletteDragging: false, dropReady: true })).toBe(
      'insert'
    )
  })
})
