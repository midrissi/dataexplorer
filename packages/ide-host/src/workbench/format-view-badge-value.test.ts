import { describe, expect, test } from 'bun:test'
import { formatViewBadgeValue } from './format-view-badge-value'

describe('formatViewBadgeValue', () => {
  test('formats small and compact counts', () => {
    expect(formatViewBadgeValue(0)).toBe('')
    expect(formatViewBadgeValue(1)).toBe('1')
    expect(formatViewBadgeValue(99)).toBe('99')
    expect(formatViewBadgeValue(100)).toBe('99+')
    expect(formatViewBadgeValue(999)).toBe('99+')
    expect(formatViewBadgeValue(1000)).toBe('1k+')
    expect(formatViewBadgeValue(2500)).toBe('2k+')
    expect(formatViewBadgeValue(1_000_000)).toBe('1M+')
  })
})
