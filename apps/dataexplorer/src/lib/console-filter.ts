import type { ConsoleLogLevel } from '~/store/console'
import { logSourcesCheckState, nextLogSourcesEnabled } from './console-log-sources'

export const CONSOLE_LOG_LEVELS: readonly ConsoleLogLevel[] = [
  'log',
  'info',
  'warn',
  'error',
  'network',
  'file',
]

export const ALL_CONSOLE_FILTERS: ConsoleLogLevel[] = [...CONSOLE_LOG_LEVELS]

export function isAllConsoleFilters(filters: readonly ConsoleLogLevel[]): boolean {
  return filters.length === CONSOLE_LOG_LEVELS.length
}

export function consoleFiltersCheckState(
  filters: readonly ConsoleLogLevel[]
): boolean | 'indeterminate' {
  return logSourcesCheckState(CONSOLE_LOG_LEVELS.map((level) => filters.includes(level)))
}

export function nextAllConsoleFilters(filters: readonly ConsoleLogLevel[]): ConsoleLogLevel[] {
  return nextLogSourcesEnabled(consoleFiltersCheckState(filters)) ? ALL_CONSOLE_FILTERS : []
}

export function toggleConsoleFilter(
  filters: readonly ConsoleLogLevel[],
  level: ConsoleLogLevel,
  on: boolean
): ConsoleLogLevel[] {
  const next = new Set(filters)
  if (on) next.add(level)
  else next.delete(level)
  return CONSOLE_LOG_LEVELS.filter((item) => next.has(item))
}

export function entryMatchesConsoleFilters(
  level: ConsoleLogLevel,
  filters: readonly ConsoleLogLevel[]
): boolean {
  if (isAllConsoleFilters(filters)) return true
  return filters.includes(level)
}
