import type {
  OrbitEmptyMode,
  OrbitLaidOutNode,
  OrbitLayout,
  OrbitModel,
  OrbitRelationKind,
  OrbitRing,
} from './types'

const CENTER = 0.5
const FIRST_RADIUS = 0.22
const RING_GAP = 0.13
const EDGE_PAD = 0.1
/** Compact chip width in unit-square space — keeps each ring from overcrowding. */
const NODE_ARC = 0.2
const MAX_PER_RING = 8

export type LayoutOrbitOptions = {
  hideEmpty?: boolean
  emptyMode?: OrbitEmptyMode
}

export function isOrbitRingEmpty(ring: OrbitRing): boolean {
  return ring.count <= 0 && !ring.entityKey
}

export function sortOrbitRings(rings: OrbitRing[]): OrbitRing[] {
  return [...rings].sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count
    return a.relation.localeCompare(b.relation)
  })
}

export function partitionOrbitRings(rings: OrbitRing[]): {
  filled: OrbitRing[]
  empty: OrbitRing[]
} {
  const filled: OrbitRing[] = []
  const empty: OrbitRing[] = []
  for (const ring of rings) {
    if (isOrbitRingEmpty(ring)) empty.push(ring)
    else filled.push(ring)
  }
  return { filled: sortOrbitRings(filled), empty: sortOrbitRings(empty) }
}

export function visibleOrbitRings(rings: OrbitRing[], hideEmpty: boolean): OrbitRing[] {
  const { filled, empty } = partitionOrbitRings(rings)
  return hideEmpty ? filled : [...filled, ...empty]
}

export function resolveOrbitEmptyMode(
  rings: OrbitRing[],
  mode: OrbitEmptyMode = 'auto'
): Exclude<OrbitEmptyMode, 'auto'> {
  if (mode !== 'auto') return mode
  return partitionOrbitRings(rings).empty.length > 0 ? 'spread' : 'hide'
}

export function maxNodesForRadius(radius: number): number {
  const circumference = 2 * Math.PI * radius
  return Math.max(5, Math.min(MAX_PER_RING, Math.floor(circumference / NODE_ARC)))
}

function placeOnRing(count: number, radius: number, startAngle: number) {
  if (count <= 0) return []
  return Array.from({ length: count }, (_, index) => {
    const angle = startAngle + (index / count) * Math.PI * 2
    return {
      x: CENTER + Math.cos(angle) * radius,
      y: CENTER + Math.sin(angle) * radius,
    }
  })
}

function packKind(
  items: OrbitRing[],
  kind: OrbitRelationKind,
  startRadius: number,
  startRingIndex: number
): Array<{ kind: OrbitRelationKind; radius: number; items: OrbitRing[]; startAngle: number }> {
  const packed: Array<{
    kind: OrbitRelationKind
    radius: number
    items: OrbitRing[]
    startAngle: number
  }> = []
  let remaining = items
  let radius = startRadius
  let ringIndex = startRingIndex
  while (remaining.length > 0) {
    const cap = maxNodesForRadius(radius)
    const slice = remaining.slice(0, cap)
    packed.push({
      kind,
      radius,
      items: slice,
      startAngle: -Math.PI / 2 + ringIndex * (Math.PI / Math.max(slice.length, 1)),
    })
    remaining = remaining.slice(slice.length)
    radius += RING_GAP
    ringIndex += 1
  }
  return packed
}

export function layoutOrbit(model: OrbitModel, options: LayoutOrbitOptions = {}): OrbitLayout {
  const emptyMode = options.hideEmpty
    ? 'hide'
    : resolveOrbitEmptyMode(model.rings, options.emptyMode ?? 'auto')
  const { filled, empty } = partitionOrbitRings(model.rings)
  const visible = emptyMode === 'hide' ? filled : [...filled, ...empty]

  const relatedEntity = visible.filter((ring) => ring.kind === 'relatedEntity')
  const relatedEntities = visible.filter((ring) => ring.kind === 'relatedEntities')

  const entityPack = packKind(relatedEntity, 'relatedEntity', FIRST_RADIUS, 0)
  const lastEntityRadius = entityPack[entityPack.length - 1]?.radius
  const manyStart = lastEntityRadius != null ? lastEntityRadius + RING_GAP : FIRST_RADIUS
  const manyPack = packKind(relatedEntities, 'relatedEntities', manyStart, entityPack.length)
  const groups = [...entityPack, ...manyPack]

  const maxRadius = groups.reduce((max, group) => Math.max(max, group.radius), 0)
  const fit = maxRadius > 0 ? Math.min(1, (0.5 - EDGE_PAD) / maxRadius) : 1
  const compact = visible.length > 7

  const nodes: OrbitLaidOutNode[] = [
    {
      id: 'center',
      role: 'center',
      x: CENTER,
      y: CENTER,
      ringIndex: 0,
      compact,
      center: model.center,
    },
  ]
  const spokes: OrbitLayout['spokes'] = []
  const rings = groups.map((group) => ({ radius: group.radius * fit }))

  groups.forEach((group, ringIndex) => {
    const radius = group.radius * fit
    const points = placeOnRing(group.items.length, radius, group.startAngle)
    group.items.forEach((ring, index) => {
      const point = points[index]
      if (!point) return
      const id = `ring:${ring.id}`
      nodes.push({
        id,
        role: group.kind,
        x: point.x,
        y: point.y,
        ringIndex: ringIndex + 1,
        compact,
        empty: isOrbitRingEmpty(ring),
        ring,
      })
      spokes.push({ fromId: 'center', toId: id })
    })
  })

  return { nodes, spokes, rings, emptyRings: empty, emptyMode }
}
