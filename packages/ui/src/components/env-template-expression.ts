/** One filter in a Liquid-style template expression (`name` or `name:arg1,arg2`). */
export type EnvTemplateFilter = {
  name: string
  args: string[]
}

/** Parsed `{{ key | filter:args | … }}` interior (without braces). */
export type EnvTemplateExpression = {
  key: string
  filters: EnvTemplateFilter[]
}

/**
 * Parse the interior of `{{…}}` into a base key and optional pipe filters.
 * Returns `null` when the key is empty after trim.
 *
 * Examples:
 * - `baseUrl` → `{ key: 'baseUrl', filters: [] }`
 * - `$faker.number.int | between:1,10` → `{ key: '$faker.number.int', filters: [{ name: 'between', args: ['1','10'] }] }`
 * - ` name | upper ` → `{ key: 'name', filters: [{ name: 'upper', args: [] }] }`
 */
export function parseTemplateExpression(inner: string): EnvTemplateExpression | null {
  const trimmed = inner.trim()
  if (!trimmed) return null

  const parts = trimmed.split('|').map((part) => part.trim())
  const key = parts[0] ?? ''
  if (!key) return null

  const filters: EnvTemplateFilter[] = []
  for (let i = 1; i < parts.length; i++) {
    const part = parts[i]
    if (!part) continue
    const colon = part.indexOf(':')
    if (colon === -1) {
      filters.push({ name: part, args: [] })
      continue
    }
    const name = part.slice(0, colon).trim()
    if (!name) continue
    filters.push({ name, args: parseFilterArgs(part.slice(colon + 1)) })
  }

  return { key, filters }
}

/**
 * Parse `arg1, arg2` after a filter colon.
 * Supports `"quoted, args"`, empty `""`, and escapes (`\,` `\n` `\t` `\r` `\\` `\x7b` `\u007b`).
 * Unquoted empty segments are dropped (`between:10, 100` still works).
 */
export function parseFilterArgs(raw: string): string[] {
  const args: string[] = []
  let i = 0
  const n = raw.length

  const skipWs = () => {
    while (i < n && (raw[i] === ' ' || raw[i] === '\t')) i += 1
  }

  while (i < n) {
    skipWs()
    if (i >= n) break
    if (raw[i] === ',') {
      i += 1
      continue
    }

    if (raw[i] === '"') {
      i += 1
      let text = ''
      while (i < n) {
        const ch = raw[i]
        if (ch === '"') {
          i += 1
          break
        }
        if (ch === '\\') {
          const decoded = readEscape(raw, i)
          text += decoded.char
          i = decoded.next
          continue
        }
        text += ch
        i += 1
      }
      args.push(text)
      skipWs()
      if (raw[i] === ',') i += 1
      continue
    }

    let text = ''
    while (i < n && raw[i] !== ',') {
      if (raw[i] === '\\') {
        const decoded = readEscape(raw, i)
        text += decoded.char
        i = decoded.next
        continue
      }
      text += raw[i]
      i += 1
    }
    const trimmed = text.trim()
    if (trimmed.length > 0) args.push(trimmed)
    if (raw[i] === ',') i += 1
  }

  return args
}

function readEscape(src: string, i: number): { char: string; next: number } {
  const next = src[i + 1]
  if (next === undefined) return { char: '\\', next: i + 1 }
  if (next === 'n') return { char: '\n', next: i + 2 }
  if (next === 't') return { char: '\t', next: i + 2 }
  if (next === 'r') return { char: '\r', next: i + 2 }
  if (next === 'u') {
    const hex = src.slice(i + 2, i + 6)
    if (/^[0-9a-fA-F]{4}$/.test(hex)) {
      return { char: String.fromCharCode(Number.parseInt(hex, 16)), next: i + 6 }
    }
  }
  if (next === 'x') {
    const hex = src.slice(i + 2, i + 4)
    if (/^[0-9a-fA-F]{2}$/.test(hex)) {
      return { char: String.fromCharCode(Number.parseInt(hex, 16)), next: i + 4 }
    }
  }
  return { char: next, next: i + 2 }
}

/** Base variable key from a brace interior (strips `| filters`). */
export function getEnvTemplateBaseKey(inner: string): string {
  return parseTemplateExpression(inner)?.key ?? inner.trim()
}
