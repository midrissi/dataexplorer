import type { OrbitLaidOutNode, OrbitRelationKind, OrbitRing } from './types'

export const ORBIT_EMPTY_ENTITY_LABEL = 'Empty'

export function isOrbitEntityLinked(ring: OrbitRing): boolean {
  return ring.kind === 'relatedEntity' && Boolean(ring.entityKey)
}

export function isOrbitSelectionPopulated(ring: OrbitRing): boolean {
  return ring.kind === 'relatedEntities' && ring.count > 0
}

export function orbitEntityStatus(
  entityKey: string | null | undefined,
  emptyLabel = ORBIT_EMPTY_ENTITY_LABEL
): string {
  return entityKey ? `#${entityKey}` : emptyLabel
}

export function orbitStatusBadge(ring: OrbitRing, emptyEntity = ORBIT_EMPTY_ENTITY_LABEL): string {
  if (ring.kind === 'relatedEntity') {
    return orbitEntityStatus(ring.entityKey, emptyEntity)
  }
  return String(ring.count)
}

export function countOrbitKinds(rings: OrbitRing[]): {
  entity: number
  selection: number
} {
  let entity = 0
  let selection = 0
  for (const ring of rings) {
    if (ring.kind === 'relatedEntity') entity += 1
    else selection += 1
  }
  return { entity, selection }
}

export function nodeRelationKind(node: OrbitLaidOutNode): OrbitRelationKind | null {
  if (node.role === 'relatedEntity' || node.role === 'relatedEntities') return node.role
  return node.ring?.kind ?? null
}
