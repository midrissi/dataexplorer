/** Shared retention limits for flow logs and the console panel. `0` means unlimited. */

export const DEFAULT_LOG_RETENTION_LIMIT = 50
export const MIN_LOG_RETENTION_LIMIT = 0
export const MAX_LOG_RETENTION_LIMIT = 2000

export function clampLogRetentionLimit(
  value: unknown,
  fallback: number = DEFAULT_LOG_RETENTION_LIMIT
): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return fallback
  const rounded = Math.round(n)
  if (rounded < 0) return fallback
  if (rounded === 0) return 0
  return Math.min(MAX_LOG_RETENTION_LIMIT, rounded)
}

/** `0` (unlimited) or non-finite → Infinity so `array.slice(-limit)` keeps every entry. */
export function runtimeLogRetentionLimit(limit: number): number {
  if (!Number.isFinite(limit) || limit <= 0) return Number.POSITIVE_INFINITY
  return limit
}

export function retainLastLogEntries<T>(entries: readonly T[], limit: number): T[] {
  const cap = runtimeLogRetentionLimit(limit)
  if (!Number.isFinite(cap) || entries.length <= cap) return entries.slice()
  return entries.slice(-cap)
}

/** Live console cap — updated by the settings store (avoids circular imports). */
let activeConsoleLimit = DEFAULT_LOG_RETENTION_LIMIT

export function setActiveConsoleLimit(value: unknown): number {
  activeConsoleLimit = clampLogRetentionLimit(value)
  return activeConsoleLimit
}

export function getActiveConsoleLimit(): number {
  return activeConsoleLimit
}
