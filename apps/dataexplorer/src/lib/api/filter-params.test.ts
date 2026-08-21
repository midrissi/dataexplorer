import { describe, expect, test } from 'bun:test'
import { coerceFilterParamValue } from './filter-params'

describe('coerceFilterParamValue', () => {
  test('number / boolean / date', () => {
    expect(coerceFilterParamValue('number', '42')).toBe(42)
    expect(coerceFilterParamValue('number', 'x')).toBe('x')
    expect(coerceFilterParamValue('boolean', 'true')).toBe(true)
    expect(coerceFilterParamValue('boolean', '0')).toBe(false)
    expect(coerceFilterParamValue('date', '  ')).toBeNull()
    expect(coerceFilterParamValue('date', '2020-01-01')).toBe('2020-01-01')
  })

  test('json', () => {
    expect(coerceFilterParamValue('json', '')).toBeNull()
    expect(coerceFilterParamValue('json', '[1,2]')).toEqual([1, 2])
    expect(coerceFilterParamValue('json', 'not-json')).toBe('not-json')
  })

  test('default string', () => {
    expect(coerceFilterParamValue('string', 'hello')).toBe('hello')
  })
})
