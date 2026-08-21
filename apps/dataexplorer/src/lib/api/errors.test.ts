import { describe, expect, test } from 'bun:test'
import { formatThrownError, isTransportError } from './errors'

describe('formatThrownError', () => {
  test('uses fallback when empty', () => {
    expect(formatThrownError(null, 'fallback')).toBe('fallback')
    expect(formatThrownError({}, 'fallback')).toBe('fallback')
  })

  test('reads Error message and cause chain', () => {
    const err = new Error('outer', { cause: new Error('inner') })
    expect(formatThrownError(err, 'x')).toBe('outer — inner')
  })

  test('prefixes reachability fallback', () => {
    expect(formatThrownError(new Error('ECONNREFUSED'), 'Could not reach http://x')).toBe(
      'Could not reach http://x: ECONNREFUSED'
    )
  })
})

describe('isTransportError', () => {
  test('detects common transport messages', () => {
    expect(isTransportError(new Error('Failed to fetch'))).toBe(true)
    expect(isTransportError(new Error('connection refused'))).toBe(true)
    expect(isTransportError(new Error('Invalid access key'))).toBe(false)
  })
})
