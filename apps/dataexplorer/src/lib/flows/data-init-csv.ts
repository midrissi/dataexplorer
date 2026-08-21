/** Parse dataInit-style CSV text and resolve `$rel_*` relation headers (genericCSVImport). */

import { parseCsv } from '~/lib/csv'

export type DataInitRelHeader = {
  /** Parent dataclass name, e.g. `Region`. */
  dataClass: string
  /** Attribute used in the parent query, e.g. `code`. */
  attribute: string
  /** N→1 relation name on the child, e.g. `region`. */
  relation: string
}

/** `$rel_{DataClass}_{attr}_{relation}` — same split as dataInitSingleton.genericCSVImport. */
export function parseDataInitRelHeader(header: string): DataInitRelHeader | null {
  const parts = header.split('_')
  if (parts.length !== 4 || parts[0] !== '$rel') return null
  const dataClass = parts[1] ?? ''
  const attribute = parts[2] ?? ''
  const relation = parts[3] ?? ''
  if (!dataClass || !attribute || !relation) return null
  return { dataClass, attribute, relation }
}

/**
 * ORDA/REST filter for a `$rel_*` parent lookup — same shape as
 * `dataInitSingleton.genericCSVImport` (`attr = 'value'`).
 *
 * Prefer literals over `:1` / `$params`: alphanumeric codes that start with a
 * digit (e.g. department `2A`) make 4D's `$params` JSON parser fail with
 * "JSON malformed. Found '2A'…" / "placeholder :1 is missing".
 */
export function buildDataInitRelFilter(attribute: string, value: string): string {
  const attr = attribute.trim()
  const escaped = value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")
  return `${attr} = '${escaped}'`
}

export function coerceDataInitCell(value: string): string | boolean | number {
  if (value === 'True') return true
  if (value === 'False') return false
  // Keep numeric-looking strings as strings when used as filter params;
  // REST coerce happens later via schema. Pure integers for FK lookups still work as strings in filters.
  return value
}

/**
 * Parse CSV into row objects. Relation headers (`$rel_…`) stay as raw string cells
 * under the original header key — resolve them with {@link applyDataInitRelations}.
 */
export function parseDataInitCsvRows(text: string): Record<string, unknown>[] {
  const table = parseCsv(text)
  if (!table) return []
  const { headers, rows } = table
  if (headers.length === 0) return []

  const out: Record<string, unknown>[] = []
  for (const cells of rows) {
    if (cells.length !== headers.length) continue
    const row: Record<string, unknown> = {}
    let empty = true
    for (let i = 0; i < headers.length; i++) {
      const header = headers[i] ?? ''
      if (!header) continue
      const raw = cells[i] ?? ''
      if (String(raw).trim() !== '') empty = false
      if (parseDataInitRelHeader(header)) {
        row[header] = String(raw)
      } else {
        row[header] = coerceDataInitCell(raw)
      }
    }
    if (!empty) out.push(row)
  }
  return out
}

export type ResolveRelatedEntity = (
  dataClass: string,
  attribute: string,
  value: string
) => Promise<{ __KEY: string } | null>

/**
 * Replace `$rel_*` headers with `{ [relation]: { __KEY } }` using parent lookups.
 * Unresolved relations are omitted (row still created without that link).
 */
export async function applyDataInitRelations(
  rows: Record<string, unknown>[],
  resolve: ResolveRelatedEntity
): Promise<Record<string, unknown>[]> {
  const cache = new Map<string, { __KEY: string } | null>()

  const out: Record<string, unknown>[] = []
  for (const row of rows) {
    const next: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(row)) {
      const rel = parseDataInitRelHeader(key)
      if (!rel) {
        next[key] = value
        continue
      }
      const lookup = String(value ?? '').trim()
      if (!lookup) continue
      const cacheKey = `${rel.dataClass}\0${rel.attribute}\0${lookup}`
      let hit = cache.get(cacheKey)
      if (hit === undefined) {
        hit = await resolve(rel.dataClass, rel.attribute, lookup)
        cache.set(cacheKey, hit)
      }
      if (hit) next[rel.relation] = hit
    }
    out.push(next)
  }
  return out
}

/**
 * Parse CSV text and resolve `$rel_*` headers into related-entity stubs.
 */
export async function buildCsvImportEntities(
  text: string,
  resolve: ResolveRelatedEntity
): Promise<Record<string, unknown>[]> {
  const rows = parseDataInitCsvRows(text)
  return applyDataInitRelations(rows, resolve)
}
