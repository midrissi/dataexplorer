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
import { prepareBulkEntities } from '~/lib/generate/bulk-generate'
import { useSettingsStore } from '~/store/settings'

import { getDataclassSchema } from './catalog'
import { client } from './client'
import {
  CREATE_ENTITIES_BATCH_SIZE,
  CREATE_ENTITIES_MEDIA_CHUNK,
  CREATE_ENTITIES_PREPARE_YIELD,
  type CreatedEntityRow,
  type CreateManyEntitiesOptions,
  clampCreateEntitiesChunk,
  type EntityQueryParams,
} from './constants'
import {
  attachCreatedEntitySelection,
  buildCreatedEntitySelectionPayload,
  emptyCreatedEntitySelection,
} from './created-selection'
import { createEntitySet, releaseEntitySet, unionEntitySets } from './entity-sets'
import { uploadFile } from './methods'
import { buildDataclassQuery } from './query'

function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) throw new DOMException('Request cancelled', 'AbortError')
}

function resolveCreateEntitiesChunkSize(needsMedia: boolean): number {
  const { createEntitiesBatchSize, createEntitiesMediaChunk } = useSettingsStore.getState()
  return clampCreateEntitiesChunk(
    needsMedia ? createEntitiesMediaChunk : createEntitiesBatchSize,
    needsMedia ? CREATE_ENTITIES_MEDIA_CHUNK : CREATE_ENTITIES_BATCH_SIZE
  )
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
 * Create multiple entities via REST `$method=entityset` (`{ __ENTITIES }`).
 * Resolves env templates per entity, then sends in batches of {@link CREATE_ENTITIES_BATCH_SIZE}.
 * Each batch returns an entity set of the created rows; multiple batches are OR-unioned.
 */
export async function createManyEntities(
  dataclassName: string,
  entities: Record<string, unknown>[],
  options?: CreateManyEntitiesOptions
) {
  const template = options?.template
  const templateCount =
    template && typeof options?.count === 'number' && Number.isFinite(options.count)
      ? Math.max(0, Math.floor(options.count))
      : 0
  const sourceRows = templateCount > 0 ? null : entities
  const total = templateCount > 0 ? templateCount : entities.length
  if (total === 0) {
    return emptyCreatedEntitySelection(dataclassName)
  }

  throwIfAborted(options?.signal)
  const listSeed = templateCount > 0 && template ? [template] : entities
  const [schema, lists] = await Promise.all([
    getDataclassSchema(dataclassName),
    loadListsForValues(listSeed),
  ])
  const env = Object.fromEntries(getActiveEnvMap())
  options?.onProgress?.(0, total, 'preparing')

  const needsMedia =
    !options?.skipMedia && schema.attributes.some((attr) => isEntityMediaAttrType(attr.type))

  const primaryKey = schema.key?.trim() || ''
  const batchSets: Array<{ id: string; uri: string }> = []
  let mutationRows: CreatedEntityRow[] = []
  let createdCount = 0
  let keptSet: { id: string; uri: string } | null = null

  const applyChunk = async (chunk: Record<string, unknown>[], progressTotal: number) => {
    throwIfAborted(options?.signal)
    const result = await client.dataclass(dataclassName).updateMany(chunk)
    mutationRows.push(...toCreatedRows(dataclassName, primaryKey, result.entities))
    if (result.entitySet.id) {
      batchSets.push({ id: result.entitySet.id, uri: result.entitySet.uri })
    }
    createdCount += chunk.length
    options?.onProgress?.(createdCount, progressTotal, 'creating')
  }

  try {
    const prepared = await prepareBulkEntities(
      {
        template: templateCount > 0 ? template : undefined,
        count: templateCount > 0 ? templateCount : undefined,
        entities: sourceRows ?? undefined,
        env,
        lists,
        attributes: schema.attributes ?? [],
      },
      {
        chunkSize: resolveCreateEntitiesChunkSize(needsMedia),
        signal: options?.signal,
        onProgress: (current, progressTotal) =>
          options?.onProgress?.(current, progressTotal, 'preparing'),
        onChunk: async (rows) => {
          const forRest = options?.skipMedia
            ? rows.map((row) => omitUnresolvedMediaFields(row, schema.attributes))
            : rows
          if (!needsMedia) {
            options?.onProgress?.(createdCount, total, 'creating')
            await applyChunk(forRest, total)
            return
          }
          const materialized = await materializeEntitiesMediaFields(forRest, schema.attributes, {
            uploadFile: (file, isImage) => uploadFile(file, isImage, options?.signal),
            concurrency: MEDIA_UPLOAD_CONCURRENCY,
            onPrepared: (done) => {
              throwIfAborted(options?.signal)
              const overall = createdCount + done
              if (overall === total || overall % CREATE_ENTITIES_PREPARE_YIELD === 0) {
                options?.onProgress?.(overall, total, 'preparing')
              }
            },
          })
          options?.onProgress?.(
            Math.min(createdCount + materialized.length, total),
            total,
            'creating'
          )
          await applyChunk(materialized, total)
        },
      }
    )
    if (prepared.unresolved.length > 0) {
      consoleService.warn(`Unresolved environment variables: ${prepared.unresolved.join(', ')}`)
    }

    keptSet = await unionEntitySets(dataclassName, batchSets)

    if (mutationRows.length < createdCount && keptSet) {
      mutationRows = await fetchAllFromEntitySet(
        dataclassName,
        keptSet.id,
        createdCount,
        primaryKey
      )
    }

    if (keptSet) {
      return buildCreatedEntitySelectionPayload(dataclassName, mutationRows, keptSet)
    }

    return attachCreatedEntitySelection(
      dataclassName,
      mutationRows,
      (dc, params) => createEntitySet(dc, params),
      {
        primaryKey,
        onWarn: (message) => consoleService.warn(message),
      }
    )
  } catch (err) {
    await Promise.allSettled(
      [...batchSets, ...(keptSet ? [keptSet] : [])].map((set) =>
        releaseEntitySet(dataclassName, set.id)
      )
    )
    throw err
  }
}

/**
 * Update multiple entities via REST `$method=entityset`, in bounded batches.
 * Each item must include __KEY and __STAMP from a prior query.
 */
export async function updateManyEntities(
  dataclassName: string,
  entities: Record<string, unknown>[]
) {
  const results = []
  const batchSets: Array<{ id: string; uri: string }> = []
  const batchSize = resolveCreateEntitiesChunkSize(false)
  try {
    for (let offset = 0; offset < entities.length; offset += batchSize) {
      const chunk = entities.slice(offset, offset + batchSize)
      const updated = await client.dataclass(dataclassName).updateMany(chunk)
      results.push(...updated.entities)
      if (updated.entitySet.id) {
        batchSets.push({ id: updated.entitySet.id, uri: updated.entitySet.uri })
      }
    }
  } finally {
    await Promise.allSettled(batchSets.map((set) => releaseEntitySet(dataclassName, set.id)))
  }
  return {
    dataclass: dataclassName,
    updated: true,
    count: results.length,
    entities: results.map((entity) => ({ ...entity, id: entity.__KEY })),
  }
}
