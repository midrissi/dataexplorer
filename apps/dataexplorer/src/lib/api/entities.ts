import type { ComputeOperation, ComputeResult, QueryOptions, SimpleComputeResult } from '@4d/rest'
import type { QueryExplainPayload } from '~/lib/query-explain/types'
import type { Entity, Pagination } from '~/store'
import { useTabsStore } from '~/store/tabs'

import { client, currentEntitySetByDataclass } from './client'
import { ENTITY_SET_TIMEOUT_SEC } from './constants'
import { releaseEntitySetOnServer } from './entity-set-lifecycle'
import {
  buildDataclassQuery,
  buildEntitySetPageOptions,
  explainFromCollection,
  getEntitiesQueryKey,
} from './query'

/**
 * Get entities from a dataclass with pagination and filtering.
 * By default fetches via an entity set: reuses it when only page/limit change; when
 * filter/sort/select change, releases the previous entity set and creates a new one.
 * Pass entitySetId to load from an existing server-side entity set (skips creation).
 * Pass createEntitySet: false to query the dataclass directly without creating an entity set.
 */
export async function getEntities(
  dataclassName: string,
  params?: {
    page?: number
    top?: number
    /** @deprecated use top */
    limit?: number
    sort?: string
    order?: 'asc' | 'desc'
    filter?: string
    select?: string[]
    /** Relation attributes to expand ($expand), e.g. ['employer'] or ['employer.*'] */
    expand?: string[]
    filterParams?: Array<{ type: string; value: string }>
    entitySetId?: string
    /** When false, query without creating/reusing an entity set. Default true when no entitySetId. */
    createEntitySet?: boolean
    /** Include `$queryplan` and `$querypath` in the REST request. */
    explain?: boolean
  }
): Promise<{
  dataclass: string
  entities: Entity[]
  pagination: Pagination
  entitySetId: string
  queryExplain: QueryExplainPayload | null
}> {
  const page = params?.page ?? 1
  const top = params?.top ?? params?.limit ?? 20
  const skip = (page - 1) * top
  const explainRequested = params?.explain === true

  // Load from an existing entity set (e.g. tab opened by entity set ID)
  if (params?.entitySetId) {
    const queryOptions = buildEntitySetPageOptions(params)
    const result = await client
      .dataclass(dataclassName)
      .entitySet(params.entitySetId)
      .fetchPage(skip, top, queryOptions)
    const total = result.__COUNT
    const totalPages = Math.ceil(total / top)
    return {
      dataclass: dataclassName,
      entities: result.__ENTITIES.map((e) => ({ ...e, id: e.__KEY })),
      pagination: {
        page,
        limit: top,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
      entitySetId: params.entitySetId,
      queryExplain: explainFromCollection(result, explainRequested),
    }
  }

  // Direct dataclass query — no server entity set
  if (params?.createEntitySet === false) {
    const result = await buildDataclassQuery(dataclassName, params).skip(skip).top(top).fetch()
    const total = result.__COUNT
    const totalPages = Math.ceil(total / top)
    return {
      dataclass: dataclassName,
      entities: result.__ENTITIES.map((e) => ({ ...e, id: e.__KEY })),
      pagination: {
        page,
        limit: top,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
      entitySetId: '',
      queryExplain: explainFromCollection(result, explainRequested),
    }
  }

  const queryKey = getEntitiesQueryKey(params)

  // Reuse existing entity set when only page/limit changed (same filter/sort/select/expand)
  const existing = currentEntitySetByDataclass.get(dataclassName)
  if (existing?.queryKey === queryKey) {
    const result = await client
      .dataclass(dataclassName)
      .entitySet(existing.entitySetId)
      .fetchPage(skip, top, buildEntitySetPageOptions(params))
    const total = result.__COUNT
    const totalPages = Math.ceil(total / top)
    return {
      dataclass: dataclassName,
      entities: result.__ENTITIES.map((e) => ({ ...e, id: e.__KEY })),
      pagination: {
        page,
        limit: top,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
      entitySetId: existing.entitySetId,
      queryExplain: explainFromCollection(result, explainRequested),
    }
  }

  const baseQuery = buildDataclassQuery(dataclassName, params)

  // Release previous entity set for this dataclass when no tab still references it
  if (existing) {
    currentEntitySetByDataclass.delete(dataclassName)
    const tabs = useTabsStore.getState().tabs
    const stillUsedByTab = tabs.some(
      (t) => t.type === 'dataclass' && t.entitySetId === existing.entitySetId
    )
    if (!stillUsedByTab) {
      await releaseEntitySetOnServer(dataclassName, existing.entitySetId)
    }
  }

  // Create entity set and fetch page from it
  const ref = await baseQuery.toEntitySet(ENTITY_SET_TIMEOUT_SEC)
  currentEntitySetByDataclass.set(dataclassName, { queryKey, entitySetId: ref.id })

  const entitySet = client.dataclass(dataclassName).entitySet(ref.id)
  const result = await entitySet.fetchPage(skip, top, buildEntitySetPageOptions(params))

  const total = result.__COUNT
  const totalPages = Math.ceil(total / top)

  return {
    dataclass: dataclassName,
    entities: result.__ENTITIES.map((e) => ({
      ...e,
      id: e.__KEY,
    })),
    pagination: {
      page,
      limit: top,
      total,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    },
    entitySetId: ref.id,
    queryExplain: explainFromCollection(result, explainRequested, {
      queryPlan: ref.queryPlan,
      queryPath: ref.queryPath,
    }),
  }
}

/**
 * Get a single entity by key
 */
export async function getEntity(dataclassName: string, key: string) {
  const entity = await client.dataclass(dataclassName).get(key)
  return {
    dataclass: dataclassName,
    entity: { ...entity, id: entity.__KEY },
  }
}

/**
 * Fetch a deferred relation (related entity or related entity set) by its
 * 4D REST `__deferred.uri`. Returns the raw JSON: a single entity object for
 * relatedEntity, or an entity collection ({ __ENTITIES, __COUNT, ... }) for
 * relatedEntities. Optional paging via top/skip applies to entity sets.
 * Set `subEntitySet` to append `$method=subentityset` when loading a related
 * (sub) entity set — always includes `$expand=<relation>` (required by 4D REST).
 */
export async function fetchRelated(
  uri: string,
  params?: {
    top?: number
    skip?: number
    subEntitySet?: boolean
    /** Relation name for `$expand` (defaults to last path segment when subEntitySet). */
    expand?: string
    sort?: string
    order?: 'asc' | 'desc'
  }
): Promise<Record<string, unknown>> {
  // Deferred URIs are absolute REST paths (e.g. "/rest/Company(1)/employees?$expand=employees").
  // Strip leading "/rest" and any query string so we control $expand/$method/$top.
  const withoutRest = uri.replace(/^\/rest/, '')
  const path = withoutRest.split('?')[0] ?? withoutRest
  const queryParams: Record<string, unknown> = {}
  if (params?.subEntitySet) {
    queryParams.$method = 'subentityset'
    const expand = params.expand?.trim() || path.split('/').filter(Boolean).at(-1) || undefined
    if (expand) queryParams.$expand = expand
  } else if (params?.expand?.trim()) {
    queryParams.$expand = params.expand.trim()
  }
  if (params?.top != null) queryParams.$top = params.top
  if (params?.skip != null) queryParams.$skip = params.skip
  if (params?.sort) queryParams.$orderby = `${params.sort} ${params.order ?? 'asc'}`
  return client.getHttpClient().get<Record<string, unknown>>(path, queryParams)
}

/**
 * Distinct values for an attribute (dataclass filter or entity set).
 * Uses `GET /{dc}/{attr}?$distinct=true` or `GET /{dc}/{attr}/$entityset/{id}?$distinct=true`.
 */
export async function getDistinctValues(params: {
  dataclass: string
  attribute: string
  entitySetId?: string
  filter?: string
  filterParams?: Array<{ type: string; value: string }>
  top?: number
  skip?: number
}): Promise<{ dataclass: string; attribute: string; values: unknown[] }> {
  const { dataclass, attribute, entitySetId, top, skip } = params
  if (entitySetId) {
    const options: QueryOptions = {}
    if (top != null) options.$top = top
    if (skip != null) options.$skip = skip
    const values = await client
      .dataclass(dataclass)
      .entitySet(entitySetId)
      .distinct(attribute, options)
    return { dataclass, attribute, values }
  }
  let query = buildDataclassQuery(dataclass, {
    filter: params.filter,
    filterParams: params.filterParams,
  })
  if (top != null) query = query.top(top)
  if (skip != null) query = query.skip(skip)
  const values = await query.distinctValues(attribute)
  return { dataclass, attribute, values }
}

/**
 * Compute aggregation on an attribute (dataclass filter or entity set).
 * Uses `$compute` on `/{dc}/{attr}` or `/{dc}/{attr}/$entityset/{id}`.
 */
export async function computeAttribute(params: {
  dataclass: string
  attribute: string
  operation?: ComputeOperation
  entitySetId?: string
  filter?: string
  filterParams?: Array<{ type: string; value: string }>
}): Promise<{
  dataclass: string
  attribute: string
  operation: ComputeOperation
  result: ComputeResult | SimpleComputeResult
}> {
  const operation = params.operation ?? '$all'
  const { dataclass, attribute, entitySetId } = params
  if (entitySetId) {
    const result = await client
      .dataclass(dataclass)
      .entitySet(entitySetId)
      .compute(attribute, operation)
    return { dataclass, attribute, operation, result }
  }
  const result = await buildDataclassQuery(dataclass, {
    filter: params.filter,
    filterParams: params.filterParams,
  }).compute(operation, attribute)
  return { dataclass, attribute, operation, result }
}

/**
 * Page through an entity set (or filtered dataclass) and return all entities.
 * Defaults to `$top=200` pages. Pass `attributes` to limit columns via `$attributes`.
 */
export async function fetchAllEntities(params: {
  dataclass: string
  entitySetId?: string
  filter?: string
  filterParams?: Array<{ type: string; value: string }>
  attributes?: string[]
  pageSize?: number
  /** Stop after this many entities. Uses a smaller page size when the cap fits in one request. */
  limit?: number
  onProgress?: (fetched: number, total: number) => void
  signal?: AbortSignal
}): Promise<{ dataclass: string; entities: Entity[]; count: number }> {
  const pageSize = params.pageSize ?? 200
  const cap = params.limit != null && params.limit > 0 ? params.limit : null

  const report = (fetched: number, total: number) => {
    const reportedTotal = cap != null ? Math.min(total, cap) : total
    const reportedFetched = cap != null ? Math.min(fetched, cap) : fetched
    params.onProgress?.(reportedFetched, reportedTotal)
  }

  if (cap != null && cap <= pageSize) {
    if (params.signal?.aborted) throw new DOMException('Request cancelled', 'AbortError')
    const page = await getEntities(params.dataclass, {
      page: 1,
      top: cap,
      filter: params.filter,
      filterParams: params.filterParams,
      select: params.attributes,
      entitySetId: params.entitySetId,
      createEntitySet: params.entitySetId ? undefined : !!params.filter,
    })
    if (params.signal?.aborted) throw new DOMException('Request cancelled', 'AbortError')
    const entities = page.entities.slice(0, cap)
    report(entities.length, page.pagination.total)
    return { dataclass: params.dataclass, entities, count: entities.length }
  }

  const all: Entity[] = []
  let total = Number.POSITIVE_INFINITY
  let skip = 0

  while (skip < total) {
    if (params.signal?.aborted) throw new DOMException('Request cancelled', 'AbortError')
    if (cap != null && all.length >= cap) break
    const page = await getEntities(params.dataclass, {
      page: Math.floor(skip / pageSize) + 1,
      top: pageSize,
      filter: params.filter,
      filterParams: params.filterParams,
      select: params.attributes,
      entitySetId: params.entitySetId,
      createEntitySet: params.entitySetId ? undefined : !!params.filter,
    })
    total = page.pagination.total
    if (params.signal?.aborted) throw new DOMException('Request cancelled', 'AbortError')
    all.push(...page.entities)
    report(all.length, total)
    if (page.entities.length === 0) break
    skip += page.entities.length
    if (all.length >= total) break
    if (cap != null && all.length >= cap) break
  }

  const entities = cap != null ? all.slice(0, cap) : all
  return { dataclass: params.dataclass, entities, count: entities.length }
}
