import type { RelationsDocument, RelationsNode } from './relations-document'
import { visibleRelationsEdges, visibleRelationsNodes } from './relations-document'

export type RelationsOrbitPosition = { x: number; y: number }

export type RelationsOrbitRing = {
  parentId: string
  /** Radius in unit space (0–1 viewBox). */
  radius: number
  childIds: string[]
}

export type RelationsOrbitLayout = {
  centerId: string
  /** Positions in unit space (0–1), center at 0.5 / 0.5. */
  positions: Record<string, RelationsOrbitPosition>
  rings: RelationsOrbitRing[]
  /** Spoke edges from center to each visible child. */
  spokes: Array<{ edgeId: string; fromId: string; toId: string }>
}

const CENTER = 0.5
/** Soft min/max ring radius in unit space. */
const MIN_RADIUS = 0.28
const MAX_RADIUS = 0.42

function sortChildren(childIds: string[], nodes: Record<string, RelationsNode>): string[] {
  return [...childIds].sort((a, b) => {
    const na = nodes[a]
    const nb = nodes[b]
    const aNull = na?.kind === 'nullRelation' ? 1 : 0
    const bNull = nb?.kind === 'nullRelation' ? 1 : 0
    if (aNull !== bNull) return aNull - bNull
    const aLabel = (na?.relation ?? na?.label ?? a).toLowerCase()
    const bLabel = (nb?.relation ?? nb?.label ?? b).toLowerCase()
    return aLabel.localeCompare(bLabel)
  })
}

/** Equal-radius ring sized for card readability (unit space). */
export function orbitRadiusForCount(count: number): number {
  if (count <= 0) return MIN_RADIUS
  // Grow slightly with count, then clamp so cards stay inside the view.
  const t = Math.min(1, Math.max(0, (count - 4) / 12))
  return MIN_RADIUS + (MAX_RADIUS - MIN_RADIUS) * t
}

export function partitionOrbitBatches(childIds: string[], maxPerRing = 24): string[][] {
  if (childIds.length === 0) return []
  if (childIds.length <= maxPerRing) return [childIds]
  const batches: string[][] = []
  for (let i = 0; i < childIds.length; i += maxPerRing) {
    batches.push(childIds.slice(i, i + maxPerRing))
  }
  return batches
}

/**
 * Layout the visible neighborhood of `centerId`: center + direct N:1 children
 * on a single dotted ring (equal distance). Nested multi-hop is out of scope.
 */
export function layoutRelationsOrbits(
  doc: RelationsDocument,
  options?: { centerId?: string }
): RelationsOrbitLayout {
  const visible = visibleRelationsNodes(doc)
  const visibleIds = new Set(visible.map((n) => n.id))
  const edges = visibleRelationsEdges(doc)
  const positions: Record<string, RelationsOrbitPosition> = {}
  const rings: RelationsOrbitRing[] = []
  const spokes: RelationsOrbitLayout['spokes'] = []

  const centerId =
    (options?.centerId && visibleIds.has(options.centerId) ? options.centerId : null) ??
    (doc.rootId && visibleIds.has(doc.rootId) ? doc.rootId : null) ??
    [...visibleIds][0] ??
    doc.rootId

  if (!centerId || visibleIds.size === 0) {
    return { centerId: doc.rootId, positions, rings, spokes }
  }

  positions[centerId] = { x: CENTER, y: CENTER }

  const childEdgeByTarget = new Map<string, (typeof edges)[number]>()
  const childIds: string[] = []
  for (const edge of edges) {
    if (edge.source !== centerId) continue
    if (!visibleIds.has(edge.target) || edge.target === centerId) continue
    if (childEdgeByTarget.has(edge.target)) continue
    childEdgeByTarget.set(edge.target, edge)
    childIds.push(edge.target)
  }

  const sorted = sortChildren(childIds, doc.nodes)
  if (sorted.length === 0) {
    return { centerId, positions, rings, spokes }
  }

  const radius = orbitRadiusForCount(sorted.length)
  rings.push({ parentId: centerId, radius, childIds: sorted })

  const startAngle = -Math.PI / 2
  sorted.forEach((childId, index) => {
    const angle = startAngle + (index / sorted.length) * Math.PI * 2
    positions[childId] = {
      x: CENTER + Math.cos(angle) * radius,
      y: CENTER + Math.sin(angle) * radius,
    }
    const edge = childEdgeByTarget.get(childId)
    if (edge) {
      spokes.push({ edgeId: edge.id, fromId: centerId, toId: childId })
    }
  })

  return { centerId, positions, rings, spokes }
}
