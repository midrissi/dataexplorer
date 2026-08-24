/**
 * Helpers to present flow log messages that embed JSON as trees in the console.
 */

export function tryParseJson(text: string): unknown | undefined {
  const trimmed = text.trim()
  if (!trimmed) return undefined
  const start = trimmed[0]
  if (start !== '{' && start !== '[') return undefined
  try {
    return JSON.parse(trimmed) as unknown
  } catch {
    return undefined
  }
}

/**
 * Find the rightmost `{…}` / `[…]` suffix that parses as JSON.
 * Returns a human prefix (e.g. "Info status:") plus the parsed value.
 */
export function extractEmbeddedJson(
  message: string
): { prefix: string; value: unknown } | undefined {
  for (let i = 0; i < message.length; i++) {
    const ch = message[i]
    if (ch !== '{' && ch !== '[') continue
    const slice = message.slice(i)
    try {
      const value = JSON.parse(slice) as unknown
      if (value === null || typeof value !== 'object') continue
      return {
        prefix: message.slice(0, i).trimEnd(),
        value,
      }
    } catch {
      /* try next brace */
    }
  }
  return undefined
}

export type FlowLogDisplay = {
  /** Text before an embedded JSON object/array (may be empty). */
  prefix: string
  /** Structured payload when the log is (or contains) JSON. */
  value?: unknown
}

/** Prefer structured `data`, otherwise recover JSON from the message string. */
export function resolveFlowLogDisplay(entry: { message: string; data?: unknown }): FlowLogDisplay {
  if (entry.data !== undefined && entry.data !== null && typeof entry.data === 'object') {
    // Timing payloads render their own table — keep only a short prefix.
    if (
      !Array.isArray(entry.data) &&
      ((entry.data as { __kind?: unknown }).__kind === 'flowTiming' ||
        (entry.data as { __kind?: unknown }).__kind === 'verboseNode')
    ) {
      return { prefix: '', value: entry.data }
    }
    const embedded = extractEmbeddedJson(entry.message)
    const prefix =
      embedded?.prefix ?? (tryParseJson(entry.message) !== undefined ? '' : entry.message.trim())
    return { prefix, value: entry.data }
  }

  if (typeof entry.data === 'string') {
    const parsed = tryParseJson(entry.data)
    if (parsed !== undefined && typeof parsed === 'object' && parsed !== null) {
      return {
        prefix: entry.message.trim() === entry.data.trim() ? '' : entry.message.trim(),
        value: parsed,
      }
    }
  }

  const whole = tryParseJson(entry.message)
  if (whole !== undefined && typeof whole === 'object' && whole !== null) {
    return { prefix: '', value: whole }
  }

  const embedded = extractEmbeddedJson(entry.message)
  if (embedded) return embedded

  return { prefix: entry.message }
}
