const REDACTED = '[REDACTED]'
const SENSITIVE_KEYS = /^(accesskey|api[-_]?key|authorization|cookie|password|secret|token)$/i

export function redactValue(value: unknown, seen = new WeakSet<object>()): unknown {
  if (value === null || typeof value !== 'object') return value
  if (seen.has(value)) return '[Circular]'
  seen.add(value)

  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, seen))
  }

  if (value instanceof Error) {
    return { name: value.name, message: value.message, stack: value.stack }
  }

  const result: Record<string, unknown> = {}
  for (const [key, item] of Object.entries(value)) {
    result[key] = SENSITIVE_KEYS.test(key) ? REDACTED : redactValue(item, seen)
  }
  return result
}

export function parseLoggedBody(
  text: string,
  contentType: string,
  truncated: boolean
): unknown {
  const suffix = truncated ? '\n… [truncated]' : ''
  if (!text) return undefined

  if (!truncated && contentType.includes('json')) {
    try {
      return redactValue(JSON.parse(text))
    } catch {
      // Preserve invalid JSON as text.
    }
  }
  return `${text}${suffix}`
}
