import type { CopySessionCallbackPayload } from './types'

function cookieValue(raw: unknown): string | null {
  return typeof raw === 'string' ? raw : null
}

function asCookieMap(value: unknown): Record<string, string> | null {
  if (!value || typeof value !== 'object') return null
  const out: Record<string, string> = {}
  if (Array.isArray(value)) {
    for (const row of value) {
      if (!row || typeof row !== 'object' || Array.isArray(row)) continue
      const rec = row as Record<string, unknown>
      const key = rec.name ?? rec.key
      if (typeof key !== 'string' || !key) continue
      const parsed = cookieValue(rec.value)
      if (parsed === null) continue
      out[key] = parsed
    }
    return out
  }
  for (const [key, raw] of Object.entries(value)) {
    if (!key) continue
    const parsed = cookieValue(raw)
    if (parsed === null) continue
    out[key] = parsed
  }
  return out
}

/** Parse a JSON callback body (desktop listener) into a typed payload. */
export function parseCopySessionPayload(raw: unknown): CopySessionCallbackPayload | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const record = raw as Record<string, unknown>
  const state = typeof record.state === 'string' ? record.state : ''
  if (!state) return null
  const cookies = asCookieMap(record.cookies)
  if (!cookies) return null
  const sessionId = typeof record.sessionId === 'string' ? record.sessionId : undefined
  return { state, cookies, sessionId }
}

/** Base64url-encode a UTF-8 string (mobile deep-link cookie payload). */
export function encodeBase64Url(value: string): string {
  const bytes = new TextEncoder().encode(value)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

/** Decode a base64url UTF-8 string. */
export function decodeBase64Url(value: string): string {
  const padded = value.replaceAll('-', '+').replaceAll('_', '/')
  const pad = padded.length % 4 === 0 ? '' : '='.repeat(4 - (padded.length % 4))
  const binary = atob(padded + pad)
  const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

export function encodeCookiesBase64Url(cookies: Record<string, string>): string {
  return encodeBase64Url(JSON.stringify(cookies))
}

export function decodeCookiesBase64Url(value: string): Record<string, string> | null {
  try {
    const parsed: unknown = JSON.parse(decodeBase64Url(value))
    return asCookieMap(parsed)
  } catch {
    return null
  }
}

/**
 * Parse `dataexplorer://copy-session?state=…&cookies=…` (or the same query on another path).
 */
export function parseCopySessionDeepLink(url: string): CopySessionCallbackPayload | null {
  try {
    const parsed = new URL(url)
    const state = parsed.searchParams.get('state') ?? ''
    const cookiesParam = parsed.searchParams.get('cookies') ?? ''
    if (!state || !cookiesParam) return null
    const cookies = decodeCookiesBase64Url(cookiesParam)
    if (!cookies) return null
    const sessionId = parsed.searchParams.get('sessionId') ?? undefined
    return { state, cookies, sessionId: sessionId || undefined }
  } catch {
    return null
  }
}
