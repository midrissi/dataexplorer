import { describe, expect, test } from 'bun:test'
import { dryRunLogData, isDryRunLogPayload } from './dry-run-log'

describe('dry-run-log', () => {
  test('stamps __kind and action', () => {
    const payload = dryRunLogData('delete', { dataClass: 'Agency', count: 490 })
    expect(isDryRunLogPayload(payload)).toBe(true)
    expect(payload.action).toBe('delete')
    expect(payload.dataClass).toBe('Agency')
    expect(payload.count).toBe(490)
  })

  test('rejects plain objects', () => {
    expect(isDryRunLogPayload({ dataClass: 'Agency', count: 1 })).toBe(false)
  })
})
