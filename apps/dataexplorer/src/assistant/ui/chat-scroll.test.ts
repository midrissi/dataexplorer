import { describe, expect, test } from 'bun:test'
import { isChatScrollNearBottom } from './chat-scroll'

describe('isChatScrollNearBottom', () => {
  test('is true when the viewport sits on the last pixels', () => {
    expect(isChatScrollNearBottom(936, 400, 1400)).toBe(true)
    expect(isChatScrollNearBottom(1000, 400, 1400)).toBe(true)
  })

  test('is false when the user has scrolled up', () => {
    expect(isChatScrollNearBottom(0, 400, 1400)).toBe(false)
    expect(isChatScrollNearBottom(800, 400, 1400)).toBe(false)
  })
})
