import { describe, expect, test } from 'bun:test'
import { entityCheckedKey, pageCheckStateFor } from './entity-checked-selection'

describe('entityCheckedKey', () => {
  test('prefers __KEY over id', () => {
    expect(entityCheckedKey({ id: '1', __KEY: 42 })).toBe('42')
  })

  test('falls back to id', () => {
    expect(entityCheckedKey({ id: 'abc' })).toBe('abc')
  })

  test('returns empty string when neither is set', () => {
    expect(entityCheckedKey({})).toBe('')
  })
})

describe('pageCheckStateFor', () => {
  test('returns false for empty page', () => {
    expect(pageCheckStateFor([], new Set(['1']))).toBe(false)
  })

  test('returns false when none checked', () => {
    expect(pageCheckStateFor(['1', '2'], new Set())).toBe(false)
  })

  test('returns true when all page keys checked', () => {
    expect(pageCheckStateFor(['1', '2'], new Set(['1', '2', '9']))).toBe(true)
  })

  test('returns indeterminate when some page keys checked', () => {
    expect(pageCheckStateFor(['1', '2', '3'], new Set(['2']))).toBe('indeterminate')
  })
})
