import type { Pagination } from '~/store'
import type { CreatedEntityRow, EntityQueryParams } from './constants'

/**
 * Extract keys from created rows for `{primaryKey} in :1`.
 * Prefer the catalog primary-key attribute — 4D REST cannot filter on `__KEY`.
 */
export function entityKeysFromCreatedRows(
  entities: CreatedEntityRow[],
  primaryKey?: string | null
): Array<string | number> {
  const pk = primaryKey?.trim() || ''
  return entities
    .map((row) => {
      const raw = (pk ? row[pk] : undefined) ?? row.__KEY ?? row.id
      if (raw == null || raw === '') return null
      const asString = String(raw)
      return /^-?\d+$/.test(asString) ? Number(asString) : asString
    })
    .filter((k): k is string | number => k != null)
}

/** Build `$filter` for an entity set of created keys (catalog PK, never `__KEY`). */
export function createdKeysEntitySetFilter(
  primaryKey: string | null | undefined,
  keys: Array<string | number>
): { filter: string; filterParams: Array<{ type: string; value: string }> } | null {
  const pk = primaryKey?.trim()
  if (!pk || keys.length === 0) return null
  return {
    filter: `${pk} in :1`,
    filterParams: [{ type: 'json', value: JSON.stringify(keys) }],
  }
}

export type CreatedEntitySelection = {
  dataclass: string
  created: true
  count: number
  entities: CreatedEntityRow[]
  entitySetId: string
  pagination: Pagination
  __entityModel: string
  __ENTITYSET?: string
}

/** Build the query-shaped create/generate stdout payload (no network). */
export function buildCreatedEntitySelectionPayload(
  dataclassName: string,
  entities: CreatedEntityRow[],
  entitySet?: { id: string; uri: string } | null
): CreatedEntitySelection {
  const count = entities.length
  return {
    dataclass: dataclassName,
    created: true,
    count,
    entities,
    entitySetId: entitySet?.id ?? '',
    pagination: {
      page: 1,
      limit: Math.max(count, 1),
      total: count,
      totalPages: count > 0 ? 1 : 0,
      hasNext: false,
      hasPrev: false,
    },
    __entityModel: dataclassName,
    ...(entitySet?.uri ? { __ENTITYSET: entitySet.uri } : {}),
  }
}

export function emptyCreatedEntitySelection(dataclassName: string): CreatedEntitySelection {
  return buildCreatedEntitySelectionPayload(dataclassName, [])
}

type CreateEntitySetFn = (
  dataclassName: string,
  params?: EntityQueryParams
) => Promise<{ id: string; uri: string; dataclass: string; count: number }>

/**
 * Attach a server entity set for bulk create/generate stdout.
 * `createEntitySet` is injected to avoid a circular import with the api facade.
 */
export async function attachCreatedEntitySelection(
  dataclassName: string,
  entities: CreatedEntityRow[],
  createEntitySet: CreateEntitySetFn,
  options?: {
    primaryKey?: string | null
    onWarn?: (message: string) => void
  }
): Promise<CreatedEntitySelection> {
  const primaryKey = options?.primaryKey
  const onWarn = options?.onWarn
  const keys = entityKeysFromCreatedRows(entities, primaryKey)
  const filterSpec = createdKeysEntitySetFilter(primaryKey, keys)
  if (!filterSpec) {
    if (entities.length > 0 && !primaryKey?.trim()) {
      onWarn?.(
        `Could not create entity set after creating ${dataclassName}: missing primary key attribute`
      )
    }
    return buildCreatedEntitySelectionPayload(dataclassName, entities)
  }

  try {
    const set = await createEntitySet(dataclassName, filterSpec)
    return buildCreatedEntitySelectionPayload(dataclassName, entities, {
      id: set.id,
      uri: set.uri,
    })
  } catch (err) {
    onWarn?.(
      `Could not create entity set after creating ${dataclassName}: ${
        err instanceof Error ? err.message : String(err)
      }`
    )
    return buildCreatedEntitySelectionPayload(dataclassName, entities)
  }
}
