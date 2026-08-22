import { describe, expect, test } from 'bun:test'
import { resolveRepeatCount } from './helpers'

describe('resolveRepeatCount', () => {
  test('keeps a literal number', () => {
    expect(resolveRepeatCount(10, (s) => s)).toBe(10)
    expect(resolveRepeatCount('10', (s) => s)).toBe(10)
  })

  test('resolves leftover $faker templates after flow resolveStr', () => {
    expect(resolveRepeatCount('{{$faker.number.int | between:7,7}}', (s) => s)).toBe(7)
  })

  test('floors and clamps below 1 to the fallback floor of 1', () => {
    expect(resolveRepeatCount(3.9, (s) => s)).toBe(3)
    expect(resolveRepeatCount(0, (s) => s)).toBe(1)
    expect(resolveRepeatCount(-2, (s) => s)).toBe(1)
  })

  test('uses fallback when the resolved value is not a number', () => {
    expect(resolveRepeatCount('{{vars.n}}', () => '', 10)).toBe(10)
    expect(resolveRepeatCount(undefined, (s) => s, 10)).toBe(10)
  })
})
