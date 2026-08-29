import { describe, expect, it } from 'bun:test'
import { targetFromOrbitNode } from './orbit-target'
import {
  countOrbitKinds,
  isOrbitEntityLinked,
  isOrbitSelectionPopulated,
  orbitEntityStatus,
  orbitStatusBadge,
} from './orbit-status'
import type { OrbitLaidOutNode, OrbitRing } from './types'

const entityLinked: OrbitRing = {
  id: 'company',
  relation: 'company',
  kind: 'relatedEntity',
  targetDataclass: 'Company',
  count: 1,
  entityKey: '7',
}

const entityNull: OrbitRing = {
  id: 'manager',
  relation: 'manager',
  kind: 'relatedEntity',
  targetDataclass: 'Employee',
  count: 0,
}

const selection: OrbitRing = {
  id: 'orders',
  relation: 'orders',
  kind: 'relatedEntities',
  targetDataclass: 'Order',
  count: 12,
  entitySetId: 'S1',
}

const selectionEmpty: OrbitRing = {
  id: 'notes',
  relation: 'notes',
  kind: 'relatedEntities',
  targetDataclass: 'Note',
  count: 0,
}

function node(role: OrbitLaidOutNode['role'], ring?: OrbitRing): OrbitLaidOutNode {
  return { id: ring?.id ?? role, role, x: 0.5, y: 0.5, ringIndex: 1, ring }
}

describe('orbit status', () => {
  it('shows Empty or #key for an entity relation', () => {
    expect(orbitStatusBadge(entityNull)).toBe('Empty')
    expect(orbitStatusBadge(entityLinked)).toBe('#7')
    expect(orbitStatusBadge(entityNull, 'Vide')).toBe('Vide')
    expect(orbitEntityStatus(null)).toBe('Empty')
    expect(orbitEntityStatus('7')).toBe('#7')
    expect(isOrbitEntityLinked(entityLinked)).toBe(true)
    expect(isOrbitEntityLinked(entityNull)).toBe(false)
  })

  it('shows the count for a selection relation', () => {
    expect(orbitStatusBadge(selection)).toBe('12')
    expect(orbitStatusBadge(selectionEmpty)).toBe('0')
    expect(isOrbitSelectionPopulated(selection)).toBe(true)
    expect(isOrbitSelectionPopulated(selectionEmpty)).toBe(false)
  })

  it('counts each relation kind', () => {
    expect(countOrbitKinds([entityLinked, entityNull, selection, selectionEmpty])).toEqual({
      entity: 2,
      selection: 2,
    })
  })
})

describe('targetFromOrbitNode', () => {
  it('opens entity details only when the related entity is linked', () => {
    expect(targetFromOrbitNode(node('relatedEntity', entityLinked))).toMatchObject({
      type: 'relatedEntity',
      entityKey: '7',
    })
    expect(targetFromOrbitNode(node('relatedEntity', entityNull))).toBeNull()
  })

  it('opens a selection only when the count is greater than 0', () => {
    expect(targetFromOrbitNode(node('relatedEntities', selection))).toMatchObject({
      type: 'relatedEntities',
      count: 12,
    })
    expect(targetFromOrbitNode(node('relatedEntities', selectionEmpty))).toBeNull()
  })
})
