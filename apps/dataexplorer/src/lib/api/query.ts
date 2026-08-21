import { normalizeOrderByExpression, type QueryOptions } from '@4d/rest'
import { consoleService } from '~/lib/console'
import { resolveEnvTemplates } from '~/lib/env'
import { getActiveEnvMap } from '~/lib/env/runtime'
import { buildQueryThis } from '~/lib/env/this-context-builders'
import { extractQueryExplain, mergeQueryExplain } from '~/lib/query-explain/extract'
import type { QueryExplainPayload } from '~/lib/query-explain/types'
import { client } from './client'
import type { EntityQueryParams } from './constants'
import { coerceFilterParams } from './filter-params'

/** Key for entity set reuse: only filter, sort, order, select, expand, filterParams (not page/limit). */
export function getEntitiesQueryKey(params?: {
  filter?: string
  sort?: string
  order?: 'asc' | 'desc'
  select?: string[]
  expand?: string[]
  filterParams?: Array<{ type: string; value: string }>
}): string {
  const filter = params?.filter ?? ''
  const sort = params?.sort ?? ''
  const order = params?.order ?? 'desc'
  const select = (params?.select ?? []).join(',')
  const expand = (params?.expand ?? []).join(',')
  const filterParams = JSON.stringify(params?.filterParams ?? [])
  return `${filter}|${sort}|${order}|${select}|${expand}|${filterParams}`
}

/**
 * Build $orderby/$attributes/$expand for entity-set page fetches.
 * Do not re-apply $filter/$params — they were already applied when the set was created.
 */
export function buildEntitySetPageOptions(params?: EntityQueryParams): QueryOptions {
  const options: QueryOptions = {}

  if (params?.sort) {
    options.$orderby = normalizeOrderByExpression(
      params.order ? `${params.sort} ${params.order}` : params.sort
    )
  }

  if (params?.select?.length) {
    options.$attributes = params.select.join(',')
  }

  if (params?.expand?.length) {
    options.$expand = params.expand.join(',')
  }

  if (params?.explain) {
    options.$queryplan = true
    options.$querypath = true
  }

  return options
}

/** Build a query builder from filter/sort/select/expand options. */
export function buildDataclassQuery(dataclassName: string, params?: EntityQueryParams) {
  let baseQuery = client.dataclass(dataclassName).all()
  if (params?.filter) {
    const thisRoot = buildQueryThis({
      dataclassName,
      queryOptions: {
        filter: params.filter,
        filterParams: params.filterParams ?? [],
        sort: params.sort ?? '',
        order: params.order ?? 'desc',
        select: params.select?.join(',') ?? '',
        top: 0,
      },
    })
    const filterResolved = resolveEnvTemplates(params.filter, getActiveEnvMap(), { this: thisRoot })
    if (filterResolved.unresolved.length > 0) {
      consoleService.warn(
        `Unresolved environment variables: ${filterResolved.unresolved.join(', ')}`
      )
    }
    baseQuery = baseQuery.filter(filterResolved.text)
    const paramValues = params?.filterParams?.length
      ? coerceFilterParams(params.filterParams, thisRoot)
      : []
    if (paramValues.length > 0) {
      baseQuery = baseQuery.params(...paramValues)
    }
  }
  if (params?.sort) {
    baseQuery = baseQuery.orderBy(params.sort, params.order ?? 'desc')
  }
  if (params?.select?.length) {
    baseQuery = baseQuery.select(...params.select)
  }
  if (params?.expand?.length) {
    baseQuery = baseQuery.expand(...params.expand)
  }
  if (params?.explain) {
    baseQuery = baseQuery.withQueryPlan().withQueryPath()
  }
  return baseQuery
}

export function explainFromCollection(
  collection: { __queryPlan?: unknown; __queryPath?: unknown },
  requested: boolean,
  extra?: { queryPlan?: unknown; queryPath?: unknown }
): QueryExplainPayload | null {
  const fromBody = extractQueryExplain(collection, requested)
  if (!requested || !extra) return fromBody
  return mergeQueryExplain(
    fromBody,
    extractQueryExplain(
      {
        __queryPlan: extra.queryPlan,
        __queryPath: extra.queryPath,
      },
      true
    )
  )
}
