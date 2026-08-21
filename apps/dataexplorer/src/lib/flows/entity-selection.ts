/** Detect REST / flow query entity selections so `for` can page through all rows. */

export type EntitySelectionRef = {
  dataclass: string
  entities: unknown[]
  entitySetId?: string
  filter?: string
  pageSize?: number
  total?: number
  hasMore: boolean
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value != null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

/** Extract entity-set UUID from `__ENTITYSET` URI or bare id. */
export function parseEntitySetId(raw: unknown): string {
  const s = String(raw ?? '').trim()
  if (!s) return ''
  const fromPath = s.match(/\$entityset\/([^/?#]+)/i)
  if (fromPath?.[1]) return fromPath[1]
  if (!s.includes('/')) return s
  const parts = s.split('/').filter(Boolean)
  return parts[parts.length - 1] ?? ''
}

function readEntities(obj: Record<string, unknown>): unknown[] | null {
  if (Array.isArray(obj.entities)) return obj.entities
  if (Array.isArray(obj.__ENTITIES)) return obj.__ENTITIES
  return null
}

function readDataclass(obj: Record<string, unknown>): string {
  const direct = obj.dataclass ?? obj.__DATACLASS ?? obj.dataClass ?? obj.__entityModel
  if (typeof direct === 'string' && direct.trim()) return direct.trim()
  const first = readEntities(obj)?.[0]
  const row = asRecord(first)
  if (row) {
    for (const key of ['__DATACLASS', '__entityModel', 'dataclass'] as const) {
      const v = row[key]
      if (typeof v === 'string' && v.trim()) return v.trim()
    }
  }
  return ''
}

/** Ensure each entity row carries `__DATACLASS` for console / ORDA labels. */
export function stampEntitiesWithDataclass(entities: unknown[], dataclass: string): unknown[] {
  const dc = dataclass.trim()
  if (!dc || entities.length === 0) return entities
  return entities.map((row) => {
    const rec = asRecord(row)
    if (!rec) return row
    if (typeof rec.__DATACLASS === 'string' && rec.__DATACLASS.trim()) return row
    return { ...rec, __DATACLASS: dc }
  })
}

function readTotal(obj: Record<string, unknown>, entityCount: number): number | undefined {
  const pagination = asRecord(obj.pagination)
  if (pagination) {
    const t = Number(pagination.total)
    if (Number.isFinite(t) && t >= 0) return t
  }
  for (const key of ['__COUNT', 'count', 'total'] as const) {
    const n = Number(obj[key])
    if (Number.isFinite(n) && n >= 0) return n
  }
  return entityCount > 0 ? undefined : 0
}

function readPageSize(obj: Record<string, unknown>, entityCount: number): number {
  const pagination = asRecord(obj.pagination)
  const limit = Number(pagination?.limit)
  if (Number.isFinite(limit) && limit > 0) return Math.floor(limit)
  return Math.max(entityCount, 1)
}

function readHasMore(
  obj: Record<string, unknown>,
  entityCount: number,
  total: number | undefined
): boolean {
  const pagination = asRecord(obj.pagination)
  if (pagination?.hasNext === true) return true
  if (total != null && total > entityCount) return true
  return false
}

/**
 * If `value` looks like a query / ORDA entity selection page, return a ref for paging.
 * Plain arrays return null (caller iterates them as-is).
 */
export function asEntitySelection(value: unknown): EntitySelectionRef | null {
  const obj = asRecord(value)
  if (!obj) return null
  const entities = readEntities(obj)
  if (!entities) return null

  const dataclass = readDataclass(obj)
  const entitySetId =
    parseEntitySetId(obj.entitySetId) ||
    parseEntitySetId(obj.__ENTITYSET) ||
    parseEntitySetId(obj.__DATASET) ||
    undefined
  const filter = typeof obj.filter === 'string' ? obj.filter : undefined
  const total = readTotal(obj, entities.length)
  const hasMore = readHasMore(obj, entities.length, total)

  // Need a way to re-query (dataclass and/or entity set).
  if (!dataclass && !entitySetId) return null

  return {
    dataclass: dataclass || '',
    entities: stampEntitiesWithDataclass(entities, dataclass),
    entitySetId: entitySetId || undefined,
    filter,
    pageSize: readPageSize(obj, entities.length),
    total,
    hasMore,
  }
}

/** True when more pages may exist beyond the current `entities` array. */
export function entitySelectionNeedsFetch(ref: EntitySelectionRef): boolean {
  if (ref.hasMore) return true
  if (ref.total != null && ref.total > ref.entities.length) return true
  // Incomplete page with a stable selection id — still refresh all pages.
  if (ref.entitySetId && ref.total == null) return true
  return false
}
