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

/** Unique parent `(dataClass, attribute)` pairs referenced by `$rel_*` columns. */
export function collectDataInitRelParents(
  rows: Record<string, unknown>[]
): Array<{ dataClass: string; attribute: string }> {
  const seen = new Set<string>()
  const out: Array<{ dataClass: string; attribute: string }> = []
  for (const row of rows) {
    for (const key of Object.keys(row)) {
      const rel = parseDataInitRelHeader(key)
      if (!rel) continue
      const id = `${rel.dataClass}\0${rel.attribute}`
      if (seen.has(id)) continue
      seen.add(id)
      out.push({ dataClass: rel.dataClass, attribute: rel.attribute })
    }
  }
  return out
}

/** Map of attribute value → entity `__KEY` for one parent dataclass/attribute. */
export type DataInitRelIndex = Map<string, string>

export function relParentIndexKey(dataClass: string, attribute: string): string {
  return `${dataClass}\0${attribute}`
}

/**
 * Replace `$rel_*` headers using prefetched parent indexes (no per-cell REST).
 * Unresolved relations are omitted.
 */
export function applyDataInitRelationsFromIndexes(
  rows: Record<string, unknown>[],
  indexes: ReadonlyMap<string, DataInitRelIndex>
): Record<string, unknown>[] {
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
      const index = indexes.get(relParentIndexKey(rel.dataClass, rel.attribute))
      const keyHit = index?.get(lookup)
      if (keyHit) next[rel.relation] = { __KEY: keyHit }
    }
    out.push(next)
  }
  return out
}

/**
 * Replace `$rel_*` headers with `{ [relation]: { __KEY } }` using parent lookups.
 * Unresolved relations are omitted (row still created without that link).
 * Prefer {@link applyDataInitRelationsFromIndexes} when importing many rows.
 */
export async function applyDataInitRelations(
  rows: Record<string, unknown>[],
  resolve: ResolveRelatedEntity
): Promise<Record<string, unknown>[]> {
  const parents = collectDataInitRelParents(rows)
  if (parents.length === 0) {
    return rows.map((row) => ({ ...row }))
  }

  const cache = new Map<string, { __KEY: string } | null>()
  // Prefetch unique values in parallel (one REST call per unique key).
  const uniqueKeys: string[] = []
  for (const row of rows) {
    for (const [key, value] of Object.entries(row)) {
      const rel = parseDataInitRelHeader(key)
      if (!rel) continue
      const lookup = String(value ?? '').trim()
      if (!lookup) continue
      const cacheKey = `${rel.dataClass}\0${rel.attribute}\0${lookup}`
      if (cache.has(cacheKey)) continue
      cache.set(cacheKey, null) // placeholder so we only schedule once
      uniqueKeys.push(cacheKey)
    }
  }

  await Promise.all(
    uniqueKeys.map(async (cacheKey) => {
      const [dataClass, attribute, lookup] = cacheKey.split('\0') as [string, string, string]
      cache.set(cacheKey, await resolve(dataClass, attribute, lookup))
    })
  )

  const indexes = new Map<string, DataInitRelIndex>()
  for (const [cacheKey, hit] of cache) {
    const [dataClass, attribute, lookup] = cacheKey.split('\0') as [string, string, string]
    if (!hit) continue
    const ik = relParentIndexKey(dataClass, attribute)
    let index = indexes.get(ik)
    if (!index) {
      index = new Map()
      indexes.set(ik, index)
    }
    index.set(lookup, hit.__KEY)
  }
  return applyDataInitRelationsFromIndexes(rows, indexes)
}

/**
 * Plan parallel import waves: an import depends on another when its `$rel_*`
 * parents include that import's dataclass.
 */
export function planCsvImportWaves(
  items: Array<{ key: string; dataClass: string; dependsOn: string[] }>
): string[][] {
  const classToKey = new Map<string, string>()
  for (const item of items) {
    if (!classToKey.has(item.dataClass)) classToKey.set(item.dataClass, item.key)
  }

  const deps = new Map<string, Set<string>>()
  for (const item of items) {
    const need = new Set<string>()
    for (const parent of item.dependsOn) {
      const parentKey = classToKey.get(parent)
      if (parentKey && parentKey !== item.key) need.add(parentKey)
    }
    deps.set(item.key, need)
  }

  const remaining = new Set(items.map((i) => i.key))
  const waves: string[][] = []
  while (remaining.size > 0) {
    const wave = [...remaining].filter((key) =>
      [...(deps.get(key) ?? [])].every((d) => !remaining.has(d))
    )
    if (wave.length === 0) {
      // Cycle / unknown — drain one in declared order.
      const fallback = items.find((i) => remaining.has(i.key))?.key
      if (!fallback) break
      waves.push([fallback])
      remaining.delete(fallback)
      continue
    }
    // Stable order within a wave (original list order).
    wave.sort((a, b) => items.findIndex((i) => i.key === a) - items.findIndex((i) => i.key === b))
    waves.push(wave)
    for (const key of wave) remaining.delete(key)
  }
  return waves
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

/** Parse CSV and resolve `$rel_*` via prefetched parent indexes. */
export function buildCsvImportEntitiesFromIndexes(
  text: string,
  indexes: ReadonlyMap<string, DataInitRelIndex>
): Record<string, unknown>[] {
  return applyDataInitRelationsFromIndexes(parseDataInitCsvRows(text), indexes)
}
