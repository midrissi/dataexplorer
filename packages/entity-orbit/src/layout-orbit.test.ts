import { describe, expect, it } from 'bun:test'
import {
  layoutOrbit,
  maxNodesForRadius,
  resolveOrbitEmptyMode,
  visibleOrbitRings,
} from './layout-orbit'
import type { OrbitModel, OrbitRing } from './types'

const model: OrbitModel = {
  center: { dataclassName: 'Customer', entityKey: '1', label: 'Ada' },
  rings: [
    {
      id: 'company',
      relation: 'company',
      kind: 'relatedEntity',
      targetDataclass: 'Company',
      count: 1,
      entityKey: '9',
    },
    {
      id: 'orders',
      relation: 'orders',
      kind: 'relatedEntities',
      targetDataclass: 'Order',
      count: 4,
    },
  ],
}

function manyRings(count: number, emptyAfter = count): OrbitRing[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `rel-${index}`,
    relation: `rel_${String(index).padStart(2, '0')}`,
    kind: 'relatedEntities' as const,
    targetDataclass: 'Thing',
    count: index < emptyAfter ? 20 - index : 0,
  }))
}

function minSatelliteDistance(model: OrbitModel, hideEmpty = false): number {
  const layout = layoutOrbit(model, { hideEmpty })
  const satellites = layout.nodes.filter((node) => node.id !== 'center')
  let min = Number.POSITIVE_INFINITY
  for (const [i, left] of satellites.entries()) {
    for (const right of satellites.slice(i + 1)) {
      min = Math.min(min, Math.hypot(left.x - right.x, left.y - right.y))
    }
  }
  return min
}

describe('layoutOrbit', () => {
  it('places the entity at the center and relations on rings', () => {
    const layout = layoutOrbit(model)
    expect(layout.nodes[0]).toMatchObject({ id: 'center', x: 0.5, y: 0.5 })
    expect(layout.rings.length).toBeGreaterThanOrEqual(2)
    expect(layout.nodes).toHaveLength(3)
    expect(layout.spokes).toHaveLength(2)
    expect(layout.emptyRings).toEqual([])
  })

  it('uses a single ring when only one kind is present', () => {
    const layout = layoutOrbit({
      ...model,
      rings: model.rings.filter((ring) => ring.kind === 'relatedEntities'),
    })
    expect(layout.rings).toHaveLength(1)
    expect(layout.nodes).toHaveLength(2)
  })

  it('hides empty relations when asked', () => {
    const rings = visibleOrbitRings(
      [
        ...model.rings,
        {
          id: 'ghost',
          relation: 'ghost',
          kind: 'relatedEntities',
          targetDataclass: 'Ghost',
          count: 0,
        },
      ],
      true
    )
    expect(rings.map((ring) => ring.id)).toEqual(['orders', 'company'])
  })

  it('places every empty relation as its own node', () => {
    const sparse: OrbitModel = {
      ...model,
      rings: [
        ...model.rings,
        {
          id: 'ghost',
          relation: 'ghost',
          kind: 'relatedEntities',
          targetDataclass: 'Ghost',
          count: 0,
        },
      ],
    }
    expect(resolveOrbitEmptyMode(sparse.rings)).toBe('spread')
    const layout = layoutOrbit(sparse)
    expect(layout.emptyMode).toBe('spread')
    expect(layout.nodes.some((node) => node.id === 'empty-cluster')).toBe(false)
    expect(layout.nodes.some((node) => node.empty && node.ring?.id === 'ghost')).toBe(true)
    expect(layout.nodes).toHaveLength(4)
  })

  it('spreads many empty relations across levels instead of clustering them', () => {
    const crowded: OrbitModel = { ...model, rings: [...model.rings, ...manyRings(16, 0)] }
    expect(resolveOrbitEmptyMode(crowded.rings)).toBe('spread')
    const layout = layoutOrbit(crowded)
    expect(layout.nodes.some((node) => node.role === 'emptyCluster')).toBe(false)
    expect(layout.nodes.filter((node) => node.empty)).toHaveLength(16)
    expect(layout.rings.length).toBeGreaterThan(2)
    expect(layout.nodes).toHaveLength(19)
  })

  it('spreads many relations across rings without stacking them', () => {
    const crowded: OrbitModel = { ...model, rings: manyRings(28) }
    const layout = layoutOrbit(crowded)
    expect(layout.rings.length).toBeGreaterThan(2)
    expect(minSatelliteDistance(crowded)).toBeGreaterThan(0.08)
    expect(layout.nodes.every((node) => node.x > 0.04 && node.x < 0.96)).toBe(true)
    expect(layout.nodes.every((node) => node.y > 0.04 && node.y < 0.96)).toBe(true)
  })

  it('caps nodes per ring from circumference', () => {
    expect(maxNodesForRadius(0.24)).toBeGreaterThanOrEqual(5)
    expect(maxNodesForRadius(0.48)).toBeGreaterThan(maxNodesForRadius(0.24))
    expect(maxNodesForRadius(0.8)).toBeLessThanOrEqual(8)
  })
})
