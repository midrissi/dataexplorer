import type { Pagination } from '~/store'
import type { CreatedEntityRow, EntityQueryParams } from './constants'

/** Extract numeric/string keys from created entity rows for `__KEY in :1`. */
export function entityKeysFromCreatedRows(entities: CreatedEntityRow[]): Array<string | number> {
  return entities
    .map((row) => {
      const raw = row.__KEY ?? row.id
      if (raw == null || raw === '') return null
      const asString = String(raw)
      return /^-?\d+$/.test(asString) ? Number(asString) : asString
    })
    .filter((k): k is string | number => k != null)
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
  onWarn?: (message: string) => void
): Promise<CreatedEntitySelection> {
  const keys = entityKeysFromCreatedRows(entities)
  if (keys.length === 0) {
    return buildCreatedEntitySelectionPayload(dataclassName, entities)
  }

  try {
    const set = await createEntitySet(dataclassName, {
      filter: '__KEY in :1',
      filterParams: [{ type: 'json', value: JSON.stringify(keys) }],
    })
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
