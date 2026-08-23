import { describe, expect, test } from 'bun:test'
import { logSourcesCheckState, nextLogSourcesEnabled } from './console-log-sources'

describe('logSourcesCheckState', () => {
  test('all off, mixed, and all on', () => {
    expect(logSourcesCheckState([false, false, false])).toBe(false)
    expect(logSourcesCheckState([true, false, true])).toBe('indeterminate')
    expect(logSourcesCheckState([true, true, true])).toBe(true)
  })
})

describe('nextLogSourcesEnabled', () => {
  test('enables unless every source is already on', () => {
    expect(nextLogSourcesEnabled(false)).toBe(true)
    expect(nextLogSourcesEnabled('indeterminate')).toBe(true)
    expect(nextLogSourcesEnabled(true)).toBe(false)
  })
})
