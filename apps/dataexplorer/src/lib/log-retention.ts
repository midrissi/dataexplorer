/** Shared retention limits for flow logs and the console panel. */

export const DEFAULT_LOG_RETENTION_LIMIT = 50
export const MIN_LOG_RETENTION_LIMIT = 10
export const MAX_LOG_RETENTION_LIMIT = 2000

export function clampLogRetentionLimit(
  value: unknown,
  fallback: number = DEFAULT_LOG_RETENTION_LIMIT
): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.max(MIN_LOG_RETENTION_LIMIT, Math.min(MAX_LOG_RETENTION_LIMIT, Math.round(n)))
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
