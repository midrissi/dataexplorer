import { describe, expect, test } from 'bun:test'
import {
  clampLogRetentionLimit,
  DEFAULT_LOG_RETENTION_LIMIT,
  retainLastLogEntries,
  runtimeLogRetentionLimit,
} from './log-retention'

describe('log-retention', () => {
  test('clampLogRetentionLimit treats 0 as unlimited and rejects negatives', () => {
    expect(clampLogRetentionLimit(0)).toBe(0)
    expect(clampLogRetentionLimit(5)).toBe(5)
    expect(clampLogRetentionLimit(75)).toBe(75)
    expect(clampLogRetentionLimit(5000)).toBe(2000)
    expect(clampLogRetentionLimit(-1)).toBe(DEFAULT_LOG_RETENTION_LIMIT)
    expect(clampLogRetentionLimit('nope')).toBe(DEFAULT_LOG_RETENTION_LIMIT)
  })

  test('retainLastLogEntries keeps everything when the limit is 0', () => {
    const items = [1, 2, 3, 4, 5]
    expect(retainLastLogEntries(items, 0)).toEqual(items)
    expect(retainLastLogEntries(items, 2)).toEqual([4, 5])
    expect(runtimeLogRetentionLimit(0)).toBe(Number.POSITIVE_INFINITY)
    expect([1, 2, 3].slice(-runtimeLogRetentionLimit(0))).toEqual([1, 2, 3])
  })
})
