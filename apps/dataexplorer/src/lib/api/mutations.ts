import { consoleService } from '~/lib/console'
import {
  isEntityMediaAttrType,
  MEDIA_UPLOAD_CONCURRENCY,
  materializeEntitiesMediaFields,
  materializeEntityMediaFields,
  omitUnresolvedMediaFields,
} from '~/lib/entity-media-templates'
import { loadListsForValues, resolveEnvTemplates, resolveEnvTemplatesDeepWithThis } from '~/lib/env'
import { coerceEntityDataBySchema } from '~/lib/env/coerce-entity-data'
import { getActiveEnvMap } from '~/lib/env/runtime'
import { buildEntityThis } from '~/lib/env/this-context-builders'

import { getDataclassSchema } from './catalog'
import { client } from './client'
import {
  CREATE_ENTITIES_BATCH_SIZE,
  CREATE_ENTITIES_MEDIA_CHUNK,
  CREATE_ENTITIES_PREPARE_YIELD,
  type CreatedEntityRow,
  type CreateManyEntitiesOptions,
  type EntityQueryParams,
} from './constants'
import {
  attachCreatedEntitySelection,
  buildCreatedEntitySelectionPayload,
  emptyCreatedEntitySelection,
} from './created-selection'
import { combineEntitySets, createEntitySet, releaseEntitySet } from './entity-sets'
import { uploadFile } from './methods'
import { buildDataclassQuery } from './query'

function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) throw new DOMException('Request cancelled', 'AbortError')
}

function toCreatedRows(
  dataclassName: string,
  primaryKey: string,
  entities: ReadonlyArray<object>
): CreatedEntityRow[] {
  return entities.map((raw) => {
    const entity = raw as Record<string, unknown>
    const key =
      entity.__KEY != null && String(entity.__KEY) !== ''
        ? String(entity.__KEY)
        : primaryKey && entity[primaryKey] != null
          ? String(entity[primaryKey])
          : ''
    const row: CreatedEntityRow = {
      ...entity,
      id: key,
      __DATACLASS:
        typeof entity.__DATACLASS === 'string' && String(entity.__DATACLASS).trim()
          ? String(entity.__DATACLASS)
          : dataclassName,
    }
    if (primaryKey && key && row[primaryKey] == null) {
      row[primaryKey] = /^-?\d+$/.test(key) ? Number(key) : key
    }
    return row
  })
}

/** Page through a cached entity set until all rows are loaded. */
async function fetchAllFromEntitySet(
  dataclassName: string,
  entitySetId: string,
  expectedTotal: number,
  primaryKey: string
): Promise<CreatedEntityRow[]> {
  const set = client.dataclass(dataclassName).entitySet(entitySetId)
  // Page at 200 — a single $top equal to expectedTotal (10k+) times out on 4D REST.
  const pageSize = 200
  const all: object[] = []
  let skip = 0
  let total = expectedTotal

  while (skip < total) {
    const page = await set.fetchPage(skip, pageSize)
    const rows = page.__ENTITIES ?? []
    if (typeof page.__COUNT === 'number' && Number.isFinite(page.__COUNT)) {
      total = page.__COUNT
    }
    all.push(...rows)
    if (rows.length === 0) break
    skip += rows.length
    if (all.length >= total) break
  }
  return toCreatedRows(dataclassName, primaryKey, all)
}

/**
 * When bulk create responses omit rows (common with pictures), recover created
 * entities via after∖before entity-set EXCEPT — works for any primary key type
 * (longint, UUID, string), unlike ordering by ID.
 */
async function recoverCreatedViaEntitySetDiff(
  dataclassName: string,
  beforeSetId: string,
  expectedCount: number,
  primaryKey: string
): Promise<{ rows: CreatedEntityRow[]; entitySet: { id: string; uri: string } | null }> {
  const afterSet = await createEntitySet(dataclassName)
  try {
    const created = await combineEntitySets(dataclassName, {
      entitySetId: afterSet.id,
      otherEntitySetId: beforeSetId,
      operator: 'EXCEPT',
    })
    if (created.operator === 'INTERSECT') {
      return { rows: [], entitySet: null }
    }
    const rows = await fetchAllFromEntitySet(
      dataclassName,
      created.entitySetId,
      created.count || expectedCount,
      primaryKey
    )
    return {
      rows,
      entitySet: { id: created.entitySetId, uri: created.uri },
    }
  } finally {
    await Promise.allSettled([
      releaseEntitySet(dataclassName, afterSet.id),
      releaseEntitySet(dataclassName, beforeSetId),
    ])
  }
}

function resolveEntityEnvTemplates<T>(
  value: T,
  lists: Record<string, readonly string[]>
): { value: T; unresolved: string[] } {
  return resolveEnvTemplatesDeepWithThis(
    value,
    getActiveEnvMap(),
    (current) => buildEntityThis(current as Record<string, unknown>),
    { lists }
  )
}

/**
 * Create a new entity
 */
export async function createEntity(dataclassName: string, data: Record<string, unknown>) {
  const [lists, schema] = await Promise.all([
    loadListsForValues([data]),
    getDataclassSchema(dataclassName),
  ])
  const resolved = resolveEntityEnvTemplates(data, lists)
  if (resolved.unresolved.length > 0) {
    consoleService.warn(`Unresolved environment variables: ${resolved.unresolved.join(', ')}`)
  }
  const coerced = coerceEntityDataBySchema(
    resolved.value as Record<string, unknown>,
    schema.attributes
  )
  const value = await materializeEntityMediaFields(coerced, schema.attributes, {
    uploadFile: (file, isImage) => uploadFile(file, isImage),
  })
  const result = await client.dataclass(dataclassName).create(value)
  return {
    dataclass: dataclassName,
    entity: { ...result, id: result.__KEY },
    created: true,
  }
}

/**
 * Update an existing entity
 */
export async function updateEntity(
  dataclassName: string,
  key: string,
  data: Record<string, unknown>
) {
  const [lists, schema] = await Promise.all([
    loadListsForValues([data, key]),
    getDataclassSchema(dataclassName),
  ])
  const thisRoot = buildEntityThis(data)
  const keyResolved = resolveEnvTemplates(key, getActiveEnvMap(), { this: thisRoot, lists })
  const resolved = resolveEntityEnvTemplates(data, lists)
  const unresolved = [...keyResolved.unresolved]
  for (const u of resolved.unresolved) {
    if (!unresolved.includes(u)) unresolved.push(u)
  }
  if (unresolved.length > 0) {
    consoleService.warn(`Unresolved environment variables: ${unresolved.join(', ')}`)
  }
  const coerced = coerceEntityDataBySchema(
    resolved.value as Record<string, unknown>,
    schema.attributes
  )
  const value = await materializeEntityMediaFields(coerced, schema.attributes, {
    uploadFile: (file, isImage) => uploadFile(file, isImage),
  })
  const result = await client.dataclass(dataclassName).update(keyResolved.text, value)
  return {
    dataclass: dataclassName,
    entity: { ...result, id: result.__KEY },
    updated: true,
  }
}

/**
 * Delete an entity
 */
export async function deleteEntity(dataclassName: string, key: string) {
  await client.dataclass(dataclassName).delete(key)
  return {
    dataclass: dataclassName,
    id: key,
    deleted: true,
  }
}

/**
 * Delete many entities in one REST request ($method=delete on keys, filter, or entity set).
 * Omit filter/keys/entitySetId to delete all entities in the dataclass.
 * @see https://developer.4d.com/docs/REST/method#methoddelete
 */
export async function deleteManyEntities(
  dataclassName: string,
  params?: EntityQueryParams & {
    entitySetId?: string
    /** Delete these entity keys via `{primaryKey} in :1` (one REST request). */
    keys?: Array<string | number>
  }
) {
  if (params?.entitySetId) {
    const entitySet = client.dataclass(dataclassName).entitySet(params.entitySetId)
    const preview = await entitySet.fetch({ $top: 0 })
    await entitySet.delete()
    return {
      dataclass: dataclassName,
      deleted: true,
      count: preview.__COUNT,
      entitySetId: params.entitySetId,
    }
  }

  if (params?.keys?.length) {
    const keys = params.keys.map((key) => {
      const raw = String(key)
      return /^-?\d+$/.test(raw) ? Number(raw) : raw
    })
    // 4D REST cannot filter on __KEY — use the catalog primary-key attribute.
    const schema = await getDataclassSchema(dataclassName)
    const primaryKey = schema.key?.trim()
    if (!primaryKey) {
      throw new Error(`Cannot delete by keys: ${dataclassName} has no primary key in catalog`)
    }
    const keyParams: EntityQueryParams = {
      filter: `${primaryKey} in :1`,
      filterParams: [{ type: 'json', value: JSON.stringify(keys) }],
    }
    const preview = await buildDataclassQuery(dataclassName, keyParams).top(0).fetch()
    await buildDataclassQuery(dataclassName, keyParams).delete()
    return {
      dataclass: dataclassName,
      deleted: true,
      count: preview.__COUNT,
      keys: params.keys.map(String),
    }
  }

  const query = buildDataclassQuery(dataclassName, params)
  const preview = await query.top(0).fetch()
  await buildDataclassQuery(dataclassName, params).delete()
  return {
    dataclass: dataclassName,
    deleted: true,
    count: preview.__COUNT,
    filter: params?.filter,
  }
}

/**
 * Create multiple entities via REST `$method=update` (array body).
 * Resolves env templates per entity, then sends in batches of {@link CREATE_ENTITIES_BATCH_SIZE}.
 */
export async function createManyEntities(
  dataclassName: string,
  entities: Record<string, unknown>[],
  options?: CreateManyEntitiesOptions
) {
  if (entities.length === 0) {
    return emptyCreatedEntitySelection(dataclassName)
  }

  throwIfAborted(options?.signal)
  const [schema, lists] = await Promise.all([
    getDataclassSchema(dataclassName),
    loadListsForValues(entities),
  ])
  const unresolved: string[] = []
  const total = entities.length
  options?.onProgress?.(0, total, 'preparing')

  const coerced = entities.map((entity) => {
    throwIfAborted(options?.signal)
    const resolved = resolveEntityEnvTemplates(entity, lists)
    for (const key of resolved.unresolved) {
      if (!unresolved.includes(key)) unresolved.push(key)
    }
    return coerceEntityDataBySchema(resolved.value as Record<string, unknown>, schema.attributes)
  })

  if (unresolved.length > 0) {
    consoleService.warn(`Unresolved environment variables: ${unresolved.join(', ')}`)
  }

  const needsMedia =
    !options?.skipMedia && schema.attributes.some((attr) => isEntityMediaAttrType(attr.type))

  const primaryKey = schema.key?.trim() || ''
  // Snapshot before creates so we can recover via EXCEPT when the mutation
  // response is truncated (PK-type agnostic: longint, UUID, string, …).
  const beforeSet = await createEntitySet(dataclassName)
  const mutationRows: CreatedEntityRow[] = []
  let createdCount = 0

  try {
    if (!needsMedia) {
      const prepared = options?.skipMedia
        ? coerced.map((row) => omitUnresolvedMediaFields(row, schema.attributes))
        : coerced
      options?.onProgress?.(total, total, 'preparing')
      options?.onProgress?.(0, prepared.length, 'creating')
      for (let offset = 0; offset < prepared.length; offset += CREATE_ENTITIES_BATCH_SIZE) {
        throwIfAborted(options?.signal)
        const chunk = prepared.slice(offset, offset + CREATE_ENTITIES_BATCH_SIZE)
        const results = await client.dataclass(dataclassName).updateMany(chunk)
        mutationRows.push(...toCreatedRows(dataclassName, primaryKey, results))
        createdCount += chunk.length
        options?.onProgress?.(createdCount, prepared.length, 'creating')
      }
    } else {
      // Upload then assign in a tight window so picture refs stay valid.
      for (let offset = 0; offset < coerced.length; offset += CREATE_ENTITIES_MEDIA_CHUNK) {
        throwIfAborted(options?.signal)
        const slice = coerced.slice(offset, offset + CREATE_ENTITIES_MEDIA_CHUNK)
        const prepared = await materializeEntitiesMediaFields(slice, schema.attributes, {
          uploadFile: (file, isImage) => uploadFile(file, isImage, options?.signal),
          concurrency: MEDIA_UPLOAD_CONCURRENCY,
          onPrepared: (done) => {
            throwIfAborted(options?.signal)
            const overall = offset + done
            if (overall === total || overall % CREATE_ENTITIES_PREPARE_YIELD === 0) {
              options?.onProgress?.(overall, total, 'preparing')
            }
          },
        })
        options?.onProgress?.(Math.min(offset + slice.length, total), total, 'creating')
        const results = await client.dataclass(dataclassName).updateMany(prepared)
        mutationRows.push(...toCreatedRows(dataclassName, primaryKey, results))
        createdCount += prepared.length
        options?.onProgress?.(createdCount, total, 'creating')
      }
    }

    const mutationComplete = mutationRows.length >= total

    if (mutationComplete) {
      await releaseEntitySet(dataclassName, beforeSet.id).catch(() => {})
      return attachCreatedEntitySelection(
        dataclassName,
        mutationRows,
        (dc, params) => createEntitySet(dc, params),
        {
          primaryKey,
          onWarn: (message) => consoleService.warn(message),
        }
      )
    }

    const recovered = await recoverCreatedViaEntitySetDiff(
      dataclassName,
      beforeSet.id,
      total,
      primaryKey
    )
    if (recovered.entitySet) {
      return buildCreatedEntitySelectionPayload(
        dataclassName,
        recovered.rows.length > 0 ? recovered.rows : mutationRows,
        recovered.entitySet
      )
    }
    return attachCreatedEntitySelection(
      dataclassName,
      recovered.rows.length > 0 ? recovered.rows : mutationRows,
      (dc, params) => createEntitySet(dc, params),
      {
        primaryKey,
        onWarn: (message) => consoleService.warn(message),
      }
    )
  } catch (err) {
    await releaseEntitySet(dataclassName, beforeSet.id).catch(() => {})
    throw err
  }
}

/**
 * Update multiple entities via REST `$method=update`, in bounded batches.
 * Each item must include __KEY and __STAMP from a prior query.
 */
export async function updateManyEntities(
  dataclassName: string,
  entities: Record<string, unknown>[]
) {
  const results = []
  for (let offset = 0; offset < entities.length; offset += CREATE_ENTITIES_BATCH_SIZE) {
    const chunk = entities.slice(offset, offset + CREATE_ENTITIES_BATCH_SIZE)
    const updated = await client.dataclass(dataclassName).updateMany(chunk)
    results.push(...updated)
  }
  return {
    dataclass: dataclassName,
    updated: true,
    count: results.length,
    entities: results.map((entity) => ({ ...entity, id: entity.__KEY })),
  }
}
