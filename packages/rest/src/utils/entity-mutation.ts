import type { Entity, EntityCollection, EntityMutationResult } from '../types'

type EntityMutationResponse<T extends Entity> =
  | EntityMutationResult<T>[]
  | EntityCollection<T>
  | EntityMutationResult<T>
  | null
  | undefined

/** Extract entity-set UUID from `__ENTITYSET` URI or bare id. */
export function parseEntitySetIdFromUri(raw: unknown): string {
  const s = String(raw ?? '').trim()
  if (!s) return ''
  const fromPath = s.match(/\$entityset\/([^/?#]+)/i)
  if (fromPath?.[1]) return fromPath[1]
  if (!s.includes('/')) return s
  const parts = s.split('/').filter(Boolean)
  return parts[parts.length - 1] ?? ''
}

export type NormalizedEntityMutation<T extends Entity = Entity> = {
  entities: EntityMutationResult<T>[]
  /** Present when the server returned (or implied) a cached entity selection. */
  entitySetId?: string
  /** Total rows in the selection when known (may exceed `entities.length`). */
  total?: number
}

/**
 * Normalize 4D REST bulk create/update responses to a flat entity array,
 * preserving entity-set metadata when the response is a paged collection.
 */
export function normalizeEntityMutationResponse<T extends Entity = Entity>(
  response: EntityMutationResponse<T>
): NormalizedEntityMutation<T> {
  if (!response) return { entities: [] }
  if (Array.isArray(response)) return { entities: response }
  if (
    typeof response === 'object' &&
    '__ENTITIES' in response &&
    Array.isArray(response.__ENTITIES)
  ) {
    const collection = response as EntityCollection<T>
    const entities = collection.__ENTITIES as unknown as EntityMutationResult<T>[]
    const entitySetId = parseEntitySetIdFromUri(collection.__ENTITYSET) || undefined
    const total =
      typeof collection.__COUNT === 'number' && Number.isFinite(collection.__COUNT)
        ? collection.__COUNT
        : undefined
    return { entities, entitySetId, total }
  }
  if (typeof response === 'object' && '__KEY' in response) {
    return { entities: [response as EntityMutationResult<T>] }
  }
  return { entities: [] }
}

/** Normalize 4D REST bulk create/update responses to a flat entity array. */
export function normalizeEntityMutationResults<T extends Entity = Entity>(
  response: EntityMutationResponse<T>
): EntityMutationResult<T>[] {
  return normalizeEntityMutationResponse(response).entities
}
