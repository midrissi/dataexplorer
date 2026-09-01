import { describe, expect, test } from 'bun:test'
import { formatDurationMs } from './format-duration'

describe('formatDurationMs', () => {
  test('formats ms and seconds', () => {
    expect(formatDurationMs(420)).toBe('420ms')
    expect(formatDurationMs(1500)).toBe('1.5s')
    expect(formatDurationMs(12_000)).toBe('12s')
    expect(formatDurationMs(65_000)).toBe('1m 5s')
  })
})
