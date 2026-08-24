import { describe, expect, test } from 'bun:test'
import { extraScrollToRevealBottom } from './scroll-log-item-on-expand'

describe('extraScrollToRevealBottom', () => {
  test('returns 0 when the item already fits', () => {
    expect(extraScrollToRevealBottom(100, 120)).toBe(0)
  })

  test('scrolls by the overflow plus padding', () => {
    expect(extraScrollToRevealBottom(200, 120, 8)).toBe(88)
  })
})
