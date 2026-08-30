import { describe, expect, test } from 'bun:test'
import { resolveBlameHoverPlacement } from './blame-hover-placement'

describe('resolveBlameHoverPlacement', () => {
  test('places above when there is room', () => {
    const box = resolveBlameHoverPlacement({
      anchorTop: 300,
      anchorLeft: 100,
      anchorHeight: 18,
      viewportWidth: 800,
      viewportHeight: 600,
      cardHeight: 200,
    })
    expect(box.side).toBe('above')
    expect(box.top).toBe(300)
  })

  test('flips below when near the top', () => {
    const box = resolveBlameHoverPlacement({
      anchorTop: 40,
      anchorLeft: 100,
      anchorHeight: 18,
      viewportWidth: 800,
      viewportHeight: 600,
      cardHeight: 200,
    })
    expect(box.side).toBe('below')
    expect(box.top).toBe(58)
  })

  test('clamps horizontally near the right edge', () => {
    const box = resolveBlameHoverPlacement({
      anchorTop: 300,
      anchorLeft: 780,
      anchorHeight: 18,
      viewportWidth: 800,
      viewportHeight: 600,
      cardWidth: 320,
    })
    expect(box.left).toBe(800 - 320 - 8)
  })
})
