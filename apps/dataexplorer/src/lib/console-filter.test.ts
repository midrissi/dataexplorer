import { describe, expect, test } from 'bun:test'
import {
  ALL_CONSOLE_FILTERS,
  consoleFiltersCheckState,
  entryMatchesConsoleFilters,
  nextAllConsoleFilters,
  toggleConsoleFilter,
} from './console-filter'

describe('consoleFiltersCheckState', () => {
  test('none, mixed, and all', () => {
    expect(consoleFiltersCheckState([])).toBe(false)
    expect(consoleFiltersCheckState(['warn', 'error'])).toBe('indeterminate')
    expect(consoleFiltersCheckState(ALL_CONSOLE_FILTERS)).toBe(true)
  })
})

describe('nextAllConsoleFilters', () => {
  test('mixed or none selects all; all clears', () => {
    expect(nextAllConsoleFilters(['log'])).toEqual(ALL_CONSOLE_FILTERS)
    expect(nextAllConsoleFilters([])).toEqual(ALL_CONSOLE_FILTERS)
    expect(nextAllConsoleFilters(ALL_CONSOLE_FILTERS)).toEqual([])
  })
})

describe('toggleConsoleFilter', () => {
  test('adds and removes in stable level order', () => {
    expect(toggleConsoleFilter(['error'], 'log', true)).toEqual(['log', 'error'])
    expect(toggleConsoleFilter(['log', 'error'], 'error', false)).toEqual(['log'])
  })
})

describe('entryMatchesConsoleFilters', () => {
  test('all levels pass every entry; otherwise only selected', () => {
    expect(entryMatchesConsoleFilters('network', ALL_CONSOLE_FILTERS)).toBe(true)
    expect(entryMatchesConsoleFilters('warn', ['error'])).toBe(false)
    expect(entryMatchesConsoleFilters('file', ['file'])).toBe(true)
    expect(entryMatchesConsoleFilters('info', [])).toBe(false)
  })
})
