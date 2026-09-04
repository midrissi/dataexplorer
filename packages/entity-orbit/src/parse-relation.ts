export type ParsedRelation = {
  kind: 'relatedEntity' | 'relatedEntities'
  count: number
  entityKey: string | null
  label: string | null
  uri: string | null
  entitySetId: string | null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === 'object' && !Array.isArray(value)
}

function isZeroKey(key: unknown): boolean {
  return key === 0 || key === '0'
}

function deferredOf(value: unknown): { uri?: string; __KEY?: unknown; image?: boolean } | null {
  if (!isRecord(value) || !isRecord(value.__deferred)) return null
  return value.__deferred as { uri?: string; __KEY?: unknown; image?: boolean }
}

function entitySetIdOf(value: Record<string, unknown>): string | null {
  const id = value.__ENTITYSET
  return typeof id === 'string' && id ? id : null
}

function countOf(value: Record<string, unknown>, fallback: number): number {
  const count = value.__COUNT
  return typeof count === 'number' && Number.isFinite(count) ? count : fallback
}

/**
 * Read a relatedEntity / relatedEntities value whether it is deferred,
 * expanded, or already a JS array (Qodly / REST).
 */
export function parseRelationValue(value: unknown): ParsedRelation | null {
  if (value == null) return null

  if (Array.isArray(value)) {
    const first = value[0]
    const key = isRecord(first) ? (first.__KEY ?? first.id) : null
    return {
      kind: 'relatedEntities',
      count: value.length,
      entityKey: key == null ? null : String(key),
      label: null,
      uri: null,
      entitySetId: null,
    }
  }

  if (!isRecord(value)) return null

  const deferred = deferredOf(value)
  if (deferred?.uri && !deferred.image) {
    const hasKey = deferred.__KEY != null && !isZeroKey(deferred.__KEY)
    if (hasKey) {
      return {
        kind: 'relatedEntity',
        count: 1,
        entityKey: String(deferred.__KEY),
        label: null,
        uri: deferred.uri,
        entitySetId: null,
      }
    }
    return {
      kind: 'relatedEntities',
      count: 0,
      entityKey: null,
      label: null,
      uri: deferred.uri,
      entitySetId: null,
    }
  }

  if (Array.isArray(value.__ENTITIES)) {
    const entities = value.__ENTITIES
    return {
      kind: 'relatedEntities',
      count: countOf(value, entities.length),
      entityKey: null,
      label: null,
      uri: null,
      entitySetId: entitySetIdOf(value),
    }
  }

  const key = value.__KEY ?? value.id
  if (key != null && !isZeroKey(key)) {
    return {
      kind: 'relatedEntity',
      count: 1,
      entityKey: String(key),
      label: null,
      uri: null,
      entitySetId: null,
    }
  }

  return null
}
