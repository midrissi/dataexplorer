import type { FormattedTerminalResult } from './result-format'

function stringifyValue(value: unknown): string {
  if (typeof value === 'string') return value
  try {
    return JSON.stringify(value, null, 2) ?? String(value)
  } catch {
    return String(value)
  }
}

/** Plain text for clipboard from a formatted terminal / flow result cell. */
export function clipboardTextForFormatted(
  formatted: FormattedTerminalResult,
  labelPrefix?: string
): string {
  let body: string
  switch (formatted.kind) {
    case 'timing':
      body = formatted.text
      break
    case 'error':
      body = formatted.message
      break
    case 'entity':
    case 'entitysel':
    case 'binary':
    case 'image':
      body = formatted.label
      break
    case 'other':
      body = stringifyValue(formatted.value)
      break
    default:
      body = stringifyValue((formatted as { value?: unknown }).value)
  }

  const prefix = labelPrefix?.trim()
  if (!prefix) return body
  if (formatted.kind === 'timing') return `${prefix}\n${body}`
  return `${prefix} ${body}`
}

export type ClipboardOutputCell = {
  timestamp: number
  kind: string
  source?: string
  errorMessage?: string
  systemMessage?: string
  markdown?: string
  formatted?: FormattedTerminalResult
  labelPrefix?: string
}

/** Full log / terminal line text for clipboard (optional timestamp). */
export function clipboardTextForOutputCell(
  cell: ClipboardOutputCell,
  options?: { includeTimestamp?: boolean }
): string {
  const includeTimestamp = options?.includeTimestamp !== false
  const ts = includeTimestamp ? `${new Date(cell.timestamp).toISOString().slice(11, 23)} ` : ''

  if (cell.kind === 'input' && cell.source != null) {
    return `${ts}${cell.source}`
  }
  if (cell.kind === 'error' && cell.errorMessage != null) {
    return `${ts}${cell.errorMessage}`
  }
  if (cell.systemMessage != null) {
    return `${ts}${cell.systemMessage}`
  }
  if (cell.markdown != null) {
    return `${ts}${cell.markdown}`
  }
  if (cell.formatted) {
    return `${ts}${clipboardTextForFormatted(cell.formatted, cell.labelPrefix)}`
  }
  return ts.trimEnd()
}

/** Console log entry → clipboard string. */
export function clipboardTextForConsoleEntry(entry: {
  timestamp: number
  message: unknown
  args?: unknown[]
}): string {
  const ts = new Date(entry.timestamp).toISOString().slice(11, 23)
  const parts = [stringifyValue(entry.message)]
  if (entry.args?.length) {
    for (const arg of entry.args) {
      parts.push(stringifyValue(arg))
    }
  }
  return `${ts} ${parts.join(' ')}`
}
