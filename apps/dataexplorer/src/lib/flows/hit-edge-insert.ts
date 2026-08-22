/** Hit-test a palette drop against a flow edge (DOM stroke or nearby segment). */

export function edgeIdFromInsertElement(el: EventTarget | null): string | undefined {
  if (!(el instanceof Element)) return undefined
  const marked = el.closest('[data-flow-edge-insert]')
  const markedId = marked?.getAttribute('data-flow-edge-insert')?.trim()
  if (markedId) return markedId
  const group = el.closest('.react-flow__edge')
  const edgeId = group?.getAttribute('data-id')?.trim()
  if (!edgeId) return undefined
  if (
    el.classList.contains('react-flow__edge-interaction') ||
    el.classList.contains('react-flow__edge-path') ||
    el.classList.contains('react-flow__edge') ||
    el.tagName.toLowerCase() === 'path'
  ) {
    return edgeId
  }
  return undefined
}

type PointRoot = {
  elementsFromPoint?: (x: number, y: number) => Element[]
  elementFromPoint?: (x: number, y: number) => Element | null
}

/** Topmost flow edge under the pointer, walking the full hit stack. */
export function hitFlowEdgeInsertTarget(
  clientX: number,
  clientY: number,
  root?: PointRoot | null
): string | undefined {
  const scope = root ?? (typeof document !== 'undefined' ? document : null)
  if (!scope) return undefined
  const hits =
    typeof scope.elementsFromPoint === 'function'
      ? scope.elementsFromPoint(clientX, clientY)
      : [scope.elementFromPoint?.(clientX, clientY)].filter(
          (el): el is Element => el instanceof Element
        )
  for (const el of hits) {
    const id = edgeIdFromInsertElement(el)
    if (id) return id
  }
  return undefined
}

export type FlowEdgeHitSegment = {
  id: string
  x1: number
  y1: number
  x2: number
  y2: number
}

function distToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1
  const dy = y2 - y1
  const len2 = dx * dx + dy * dy
  if (len2 === 0) return Math.hypot(px - x1, py - y1)
  let t = ((px - x1) * dx + (py - y1) * dy) / len2
  t = Math.max(0, Math.min(1, t))
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy))
}

/** Nearest edge whose handle-to-handle segment is within `maxDist` of the point. */
export function nearestEdgeOnSegments(
  point: { x: number; y: number },
  segments: FlowEdgeHitSegment[],
  maxDist: number
): string | undefined {
  let bestId: string | undefined
  let best = maxDist
  for (const seg of segments) {
    const d = distToSegment(point.x, point.y, seg.x1, seg.y1, seg.x2, seg.y2)
    if (d < best) {
      best = d
      bestId = seg.id
    }
  }
  return bestId
}

const FALLBACK_NODE_WIDTH = 220
const FALLBACK_NODE_HEIGHT = 48

type GraphNode = {
  id: string
  position: { x: number; y: number }
  width?: number | null
  height?: number | null
  measured?: { width?: number; height?: number }
}

/** Handle-to-handle segments for magnetic edge insert when the stroke is missed. */
export function edgeHitSegmentsFromGraph(
  nodes: GraphNode[],
  edges: Array<{ id: string; source: string; target: string }>
): FlowEdgeHitSegment[] {
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const segments: FlowEdgeHitSegment[] = []
  for (const edge of edges) {
    const source = byId.get(edge.source)
    const target = byId.get(edge.target)
    if (!source || !target) continue
    const sw = source.measured?.width ?? source.width ?? FALLBACK_NODE_WIDTH
    const sh = source.measured?.height ?? source.height ?? FALLBACK_NODE_HEIGHT
    const th = target.measured?.height ?? target.height ?? FALLBACK_NODE_HEIGHT
    segments.push({
      id: edge.id,
      x1: source.position.x + sw,
      y1: source.position.y + sh / 2,
      x2: target.position.x,
      y2: target.position.y + th / 2,
    })
  }
  return segments
}

/** Nearest eligible edge for Shift-dropping an existing node onto a wire. */
export function hitEdgeForNodeMove(
  clientX: number,
  clientY: number,
  flowPos: { x: number; y: number },
  nodeId: string,
  nodes: GraphNode[],
  edges: Array<{ id: string; source: string; target: string }>,
  maxDist: number,
  root?: PointRoot | null
): string | undefined {
  const eligible = edges.filter((edge) => edge.source !== nodeId && edge.target !== nodeId)
  if (eligible.length === 0) return undefined
  const allowed = new Set(eligible.map((edge) => edge.id))
  const fromDom = hitFlowEdgeInsertTarget(clientX, clientY, root)
  if (fromDom && allowed.has(fromDom)) return fromDom
  return nearestEdgeOnSegments(flowPos, edgeHitSegmentsFromGraph(nodes, eligible), maxDist)
}
