import { isOrbitEntityLinked, isOrbitSelectionPopulated } from './orbit-status'
import type { OrbitLaidOutNode, OrbitSelectTarget } from './types'

export function targetFromOrbitNode(node: OrbitLaidOutNode): OrbitSelectTarget | null {
  if (node.role === 'center' && node.center) {
    return {
      type: 'center',
      dataclassName: node.center.dataclassName,
      entityKey: node.center.entityKey,
    }
  }
  const entityKey = node.ring?.entityKey
  if (node.role === 'relatedEntity' && node.ring && entityKey && isOrbitEntityLinked(node.ring)) {
    return {
      type: 'relatedEntity',
      dataclassName: node.ring.targetDataclass,
      entityKey,
      relation: node.ring.relation,
    }
  }
  if (node.role === 'relatedEntities' && node.ring && isOrbitSelectionPopulated(node.ring)) {
    return {
      type: 'relatedEntities',
      dataclassName: node.ring.targetDataclass,
      relation: node.ring.relation,
      entitySetId: node.ring.entitySetId ?? null,
      uri: node.ring.uri ?? null,
      count: node.ring.count,
    }
  }
  return null
}
