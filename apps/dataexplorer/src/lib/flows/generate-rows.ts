import { coerceToIterable } from './blocks/helpers'
import { getPath } from './templates'
import type { GenerateZipSpec } from './types'

const DEFERRED_ENV_RE = /\{\{\s*\$(faker|pick|files|sample|unique|repeat|this|lists|auto)\b/

/** Keep `$faker` / `$pick` / `$files` / `$auto` strings for per-row resolve in createMany. */
export function prepareGenerateFieldValue(
  value: unknown,
  resolveStr: (s: string) => string
): unknown {
  if (typeof value !== 'string') return value
  if (DEFERRED_ENV_RE.test(value)) return value
  const trimmed = value.trim()
  if (!trimmed) return value
  try {
    return JSON.parse(resolveStr(value))
  } catch {
    return resolveStr(value)
  }
}

export function prepareGenerateFields(
  fields: Record<string, unknown> | undefined,
  resolveStr: (s: string) => string
): Record<string, unknown> {
  const next: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(fields ?? {})) {
    next[key] = prepareGenerateFieldValue(value, resolveStr)
  }
  return next
}

export function entityAttr(row: unknown, attr: string): unknown {
  if (row == null || typeof row !== 'object' || Array.isArray(row)) return undefined
  const rec = row as Record<string, unknown>
  if (rec[attr] !== undefined && rec[attr] !== null) return rec[attr]
  if (attr === 'ID' && rec.__KEY != null) return rec.__KEY
  if (attr === '__KEY' && rec.ID != null) return rec.ID
  return undefined
}

export function resolveZipValues(
  spec: GenerateZipSpec,
  root: Record<string, unknown>
): { field: string; values: unknown[] } {
  const field = spec.field.trim()
  const from = spec.from.trim()
  const raw = getPath(root, from)
  const list = coerceToIterable(raw) ?? (Array.isArray(raw) ? raw : null)
  if (!field || !list) return { field, values: [] }
  const attr = spec.attr?.trim() || 'ID'
  return { field, values: list.map((row) => entityAttr(row, attr)) }
}

/** 4D REST relatedEntity wants `{ __KEY }`; storage FKs (`address_id`, `ID_agency`) stay scalar. */
export function wrapZipFkValue(field: string, value: unknown): unknown {
  if (value == null || typeof value === 'object') return value
  if (/_id$/i.test(field) || /^ID_/i.test(field) || field === 'ID' || field === '__KEY') {
    return value
  }
  return { __KEY: value }
}

export function buildGenerateEntities(
  fields: Record<string, unknown>,
  count: number,
  zip: Array<{ field: string; values: unknown[] }>
): Record<string, unknown>[] {
  const n = Math.max(0, Math.floor(count))
  return Array.from({ length: n }, (_, i) => {
    const row: Record<string, unknown> = { ...fields }
    for (const col of zip) {
      if (i < col.values.length) row[col.field] = wrapZipFkValue(col.field, col.values[i])
    }
    return row
  })
}

export function repeatEachItems(
  items: unknown[],
  times: (item: unknown, index: number) => number
): unknown[] {
  const out: unknown[] = []
  for (let i = 0; i < items.length; i++) {
    const n = Math.max(1, Math.floor(times(items[i], i)))
    for (let k = 0; k < n; k++) out.push(items[i])
  }
  return out
}
