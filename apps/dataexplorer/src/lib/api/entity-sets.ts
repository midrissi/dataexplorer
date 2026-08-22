import { client, normalizeEntitySetOperator } from './client'
import {
  ENTITY_SET_TIMEOUT_SEC,
  type EntityQueryParams,
  type EntitySetReleaseInput,
} from './constants'
import {
  detachEntitySetFromTabs,
  detachEntitySetsFromTabs,
  normalizeEntitySetReleaseInput,
  releaseEntitySetOnServer,
} from './entity-set-lifecycle'
import { buildDataclassQuery } from './query'

/**
 * Create a cached entity set on the server from filter/sort/select options.
 */
export async function createEntitySet(
  dataclassName: string,
  params?: EntityQueryParams
): Promise<{ id: string; uri: string; dataclass: string; count: number }> {
  const baseQuery = buildDataclassQuery(dataclassName, params)
  const ref = await baseQuery.toEntitySet(ENTITY_SET_TIMEOUT_SEC)
  return {
    id: ref.id,
    uri: ref.uri,
    dataclass: dataclassName,
    count: ref.count,
  }
}

/**
 * OR together one or more cached entity sets. Releases intermediate operands and
 * returns the surviving set (or null when none of the ids are usable).
 */
export async function unionEntitySets(
  dataclassName: string,
  sets: Array<{ id: string; uri: string }>
): Promise<{ id: string; uri: string } | null> {
  const unique: Array<{ id: string; uri: string }> = []
  const seen = new Set<string>()
  for (const set of sets) {
    const id = set.id.trim()
    if (!id || seen.has(id)) continue
    seen.add(id)
    unique.push({ id, uri: set.uri })
  }
  if (unique.length === 0) return null
  const first = unique[0]
  if (!first) return null
  if (unique.length === 1) return first

  const produced: Array<{ id: string; uri: string }> = []
  try {
    let current = first
    for (let i = 1; i < unique.length; i++) {
      const other = unique[i]
      if (!other) continue
      const combined = await combineEntitySets(dataclassName, {
        entitySetId: current.id,
        otherEntitySetId: other.id,
        operator: 'OR',
      })
      if (combined.operator === 'INTERSECT') {
        throw new Error('unionEntitySets expected OR to return an entity set')
      }
      const next = { id: combined.entitySetId, uri: combined.uri }
      produced.push(next)
      await Promise.allSettled([
        releaseEntitySet(dataclassName, current.id),
        releaseEntitySet(dataclassName, other.id),
      ])
      current = next
    }
    return current
  } catch (err) {
    await Promise.allSettled(produced.map((set) => releaseEntitySet(dataclassName, set.id)))
    throw err
  }
}

/**
 * Combine two cached entity sets on the same dataclass ($logicOperator + $otherCollection).
 * AND/OR/EXCEPT create a new entity set; INTERSECT returns whether they share any entity.
 */
export async function combineEntitySets(
  dataclassName: string,
  params: {
    entitySetId: string
    otherEntitySetId: string
    operator: string
  }
): Promise<
  | {
      dataclass: string
      operator: 'INTERSECT'
      entitySetId: string
      otherEntitySetId: string
      intersects: boolean
    }
  | {
      dataclass: string
      operator: 'AND' | 'OR' | 'EXCEPT'
      entitySetId: string
      sourceEntitySetIds: [string, string]
      uri: string
      count: number
    }
> {
  const operator = normalizeEntitySetOperator(params.operator)
  if (!operator) {
    throw new Error('operator must be AND, OR, EXCEPT, or INTERSECT')
  }

  const entitySetId = params.entitySetId.trim()
  const otherEntitySetId = params.otherEntitySetId.trim()
  if (!entitySetId || !otherEntitySetId) {
    throw new Error('entitySetId and otherEntitySetId are required')
  }

  const entitySet = client.dataclass(dataclassName).entitySet(entitySetId)

  if (operator === 'INTERSECT') {
    const intersects = await entitySet.intersects(otherEntitySetId)
    return {
      dataclass: dataclassName,
      operator,
      entitySetId,
      otherEntitySetId,
      intersects,
    }
  }

  const combined = await entitySet.combineToEntitySet(
    operator,
    otherEntitySetId,
    ENTITY_SET_TIMEOUT_SEC
  )
  const preview = await combined.fetch({ $top: 0 })
  const baseUrl = client.getHttpClient().getBaseUrl()
  return {
    dataclass: dataclassName,
    operator,
    entitySetId: combined.id,
    sourceEntitySetIds: [entitySetId, otherEntitySetId],
    uri: `${baseUrl}/rest/${dataclassName}/$entityset/${combined.id}`,
    count: preview.__COUNT,
  }
}

/**
 * Release a cached entity set from the server ($method=release).
 */
export async function releaseEntitySet(dataclassName: string, entitySetId: string) {
  const { dataClass, entitySetId: id } = normalizeEntitySetReleaseInput(dataclassName, entitySetId)
  const detachedTabs = detachEntitySetFromTabs(dataClass, id)
  await releaseEntitySetOnServer(dataClass, id)
  return {
    dataclass: dataClass,
    entitySetId: id,
    released: true,
    detachedTabs,
  }
}

/**
 * Release multiple cached entity sets ($method=release).
 */
export async function releaseEntitySets(entitySets: EntitySetReleaseInput[]) {
  if (!Array.isArray(entitySets) || entitySets.length === 0) {
    throw new Error('entitySets must be a non-empty array')
  }

  const normalized = entitySets.map((item) =>
    normalizeEntitySetReleaseInput(item.dataClass, item.entitySetId)
  )
  const detachedTabs = detachEntitySetsFromTabs(normalized)
  const results = []

  for (const { dataClass, entitySetId } of normalized) {
    await releaseEntitySetOnServer(dataClass, entitySetId)
    results.push({
      dataclass: dataClass,
      entitySetId,
      released: true,
    })
  }

  return {
    count: results.length,
    detachedTabs,
    results,
  }
}
