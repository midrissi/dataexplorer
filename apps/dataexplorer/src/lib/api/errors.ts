/**
 * Flatten an unknown thrown value (and Error.cause chain) into a readable message.
 */
export function formatThrownError(error: unknown, fallback: string): string {
  const parts: string[] = []
  if (error instanceof Error) {
    if (error.message.trim()) parts.push(error.message.trim())
    let cause: unknown = error.cause
    let depth = 0
    while (cause != null && depth < 5) {
      if (cause instanceof Error) {
        if (cause.message.trim()) parts.push(cause.message.trim())
        cause = cause.cause
      } else {
        const text = String(cause).trim()
        if (text) parts.push(text)
        break
      }
      depth += 1
    }
  } else if (typeof error === 'string' && error.trim()) {
    parts.push(error.trim())
  } else if (error && typeof error === 'object' && 'message' in error) {
    const text = String((error as { message: unknown }).message ?? '').trim()
    if (text) parts.push(text)
  }
  const unique = [...new Set(parts.filter(Boolean))]
  if (unique.length === 0) return fallback
  // Prefer "fallback: detail" when fallback is a reachability prefix and detail differs.
  if (
    fallback &&
    !unique[0]?.startsWith(fallback) &&
    /could not reach|unreachable/i.test(fallback)
  ) {
    return `${fallback}: ${unique.join(' — ')}`
  }
  return unique.join(' — ')
}

const TRANSPORT_ERROR_RE =
  /failed to fetch|networkerror|load failed|network request failed|fetch failed|error sending request|tcp connect|connection refused|timed out|timeout|unreachable|dns|name or service not known|nodename nor servname|could not reach/i

/** True when the failure is transport-level (server down) rather than bad credentials. */
export function isTransportError(error: unknown): boolean {
  const message = formatThrownError(error, '').toLowerCase()
  if (!message) return false
  return TRANSPORT_ERROR_RE.test(message)
}
