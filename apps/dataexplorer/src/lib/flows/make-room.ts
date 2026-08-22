import type { FlowEdge, FlowNode } from './types'

/** Horizontal slack between node boxes (layout column 280 − typical width 220). */
export const FLOW_INSERT_GAP = 60

export const FLOW_NODE_FALLBACK_WIDTH = 220

/** Visible width used when the canvas has not stored a measured size. */
export function flowNodeWidth(node: Pick<FlowNode, 'type' | 'width'>): number {
  if (typeof node.width === 'number' && node.width > 0) return node.width
  if (node.type === 'log') return 180
  if (node.type === 'note') return 280
  return FLOW_NODE_FALLBACK_WIDTH
}

/** `rootId` plus every node reachable by following outgoing edges. */
export function descendantNodeIds(edges: readonly FlowEdge[], rootId: string): Set<string> {
  const outgoing = new Map<string, string[]>()
  for (const edge of edges) {
    const list = outgoing.get(edge.source)
    if (list) list.push(edge.target)
    else outgoing.set(edge.source, [edge.target])
  }
  const seen = new Set<string>()
  const stack = [rootId]
  while (stack.length > 0) {
    const id = stack.pop()
    if (id == null) continue
    if (seen.has(id)) continue
    seen.add(id)
    const next = outgoing.get(id)
    if (!next) continue
    for (const target of next) stack.push(target)
  }
  return seen
}

function nodesToShift(
  nodes: readonly FlowNode[],
  edges: readonly FlowEdge[],
  sourceId: string,
  target: FlowNode,
  ignoreNodeIds?: ReadonlySet<string>
): Set<string> {
  const downstream = descendantNodeIds(edges, target.id)
  const threshold = target.position.x
  const ids = new Set<string>()
  for (const node of nodes) {
    if (node.id === sourceId) continue
    if (ignoreNodeIds?.has(node.id)) continue
    if (downstream.has(node.id) || node.position.x >= threshold) ids.add(node.id)
  }
  return ids
}

/**
 * Open a horizontal slot between `source` and `target` for a node of `insertedWidth`.
 * Pushes the target, its descendants, and anything in the same column or to the right.
 */
export function makeRoomOnEdge(
  nodes: FlowNode[],
  edges: readonly FlowEdge[],
  sourceId: string,
  targetId: string,
  insertedWidth: number,
  preferred?: { x: number; y: number },
  ignoreNodeIds?: ReadonlySet<string>
): { nodes: FlowNode[]; position: { x: number; y: number } } {
  const source = nodes.find((node) => node.id === sourceId)
  const target = nodes.find((node) => node.id === targetId)
  if (!source || !target) {
    return { nodes, position: preferred ?? { x: 0, y: 0 } }
  }

  const mid = {
    x: (source.position.x + target.position.x) / 2,
    y: (source.position.y + target.position.y) / 2,
  }

  // Back-edges / right-to-left wires: do not shove the target further right.
  if (target.position.x < source.position.x) {
    return { nodes, position: preferred ?? mid }
  }

  const sourceRight = source.position.x + flowNodeWidth(source)
  const needed = insertedWidth + FLOW_INSERT_GAP * 2
  const shift = Math.max(0, needed - (target.position.x - sourceRight))
  const move = nodesToShift(nodes, edges, sourceId, target, ignoreNodeIds)
  const shifted =
    shift === 0
      ? nodes
      : nodes.map((node) =>
          move.has(node.id)
            ? { ...node, position: { x: node.position.x + shift, y: node.position.y } }
            : node
        )

  const nextTarget = shifted.find((node) => node.id === targetId) ?? target
  const slotLeft = sourceRight + FLOW_INSERT_GAP
  const slotRight = nextTarget.position.x - FLOW_INSERT_GAP - insertedWidth
  const maxX = Math.max(slotLeft, slotRight)
  const x = preferred ? Math.min(Math.max(preferred.x, slotLeft), maxX) : (slotLeft + maxX) / 2
  const y = preferred?.y ?? (source.position.y + nextTarget.position.y) / 2
  return { nodes: shifted, position: { x, y } }
}
