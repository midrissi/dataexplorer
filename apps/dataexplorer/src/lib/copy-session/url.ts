import { DEFAULT_COPY_SESSION_PATH } from './types'

/** True when the wizard URL has a host we can build a sign-in link against. */
export function isUsableServerUrl(baseUrl: string): boolean {
  return originFromBaseUrl(baseUrl) !== null
}

/** Origin (`https://host:port`) for a connection URL, or `null` if it cannot be parsed. */
export function originFromBaseUrl(baseUrl: string): string | null {
  const trimmed = baseUrl.trim()
  if (!trimmed) return null
  try {
    const withScheme = /^[a-zA-Z][a-zA-Z\d+.-]*:/.test(trimmed) ? trimmed : `http://${trimmed}`
    const url = new URL(withScheme)
    if (!url.hostname) return null
    return url.origin
  } catch {
    return null
  }
}

/**
 * JSON collection for 4D REST GET `$params` (optional). Prefer `callback` and `state`
 * query params — xbox JSON-parses `$params` before the method runs.
 */
export function formatCopySessionParams(callbackUrl: string, state: string): string {
  return `'${JSON.stringify([callbackUrl, state])}'`
}

/**
 * Join a server base URL with a singleton/catalog path.
 * Passes callback and state as normal query params so 4D can read them via
 * WEB GET VARIABLES / X-URL instead of REST `$params` JSON.
 */
export function buildCopySessionUrl(options: {
  baseUrl: string
  path?: string
  callbackUrl: string
  state: string
}): string {
  const originBase = options.baseUrl.trim().replace(/\/+$/, '')
  const rawPath = (options.path?.trim() || DEFAULT_COPY_SESSION_PATH).trim()
  const path = rawPath.startsWith('/') ? rawPath : `/${rawPath}`
  const joined = `${originBase}${path}`
  const sep = joined.includes('?') ? '&' : '?'
  const callback = encodeURIComponent(options.callbackUrl)
  const state = encodeURIComponent(options.state)
  return `${joined}${sep}callback=${callback}&state=${state}`
}
