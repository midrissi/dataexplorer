import { isFlowBoundaryNodeType } from './boundaries'
import { createFlowNode } from './create-node'
import { flowNodeWidth, makeRoomOnEdge } from './make-room'
import { ensureNodePorts } from './ports'
import { queryOutputPorts } from './query-config'
import type { FlowDocument, FlowEdge, FlowNode, FlowNodeType, QueryConfig } from './types'

function primarySourceHandle(node: FlowNode): string {
  if (node.type === 'query') {
    const ports = queryOutputPorts((node.data.config ?? {}) as QueryConfig)
    return ports[0]?.name || 'stdout'
  }
  const outputs = node.data.outputs ?? []
  const first = outputs.find((p) => p.name !== 'error')
  return first?.name || 'stdout'
}

function primaryTargetHandle(node: FlowNode): string {
  const inputs = node.data.inputs ?? []
  const first = inputs.find((p) => p.name !== 'error')
  return first?.name || 'in'
}

function nextEdgeId(edges: FlowEdge[], prefer: string): string {
  const ids = new Set(edges.map((e) => e.id))
  if (!ids.has(prefer)) return prefer
  let i = edges.length + 1
  let id = `e${i}`
  while (ids.has(id)) {
    i += 1
    id = `e${i}`
  }
  return id
}

function spliceNodeBetween(
  edges: FlowEdge[],
  edge: FlowEdge,
  node: FlowNode,
  source: FlowNode,
  target: FlowNode
): FlowEdge[] {
  const remaining = edges.filter((e) => e.id !== edge.id)
  const outHandle = edge.sourceHandle ?? primarySourceHandle(ensureNodePorts(source))
  const inHandle = edge.targetHandle ?? primaryTargetHandle(ensureNodePorts(target))
  const newOut = primarySourceHandle(ensureNodePorts(node))
  const newIn = primaryTargetHandle(ensureNodePorts(node))
  const e1 = nextEdgeId(remaining, `${edge.id}_a`)
  const e2 = nextEdgeId([...remaining, { id: e1 } as FlowEdge], `${edge.id}_b`)
  return [
    ...remaining,
    {
      id: e1,
      source: edge.source,
      target: node.id,
      sourceHandle: outHandle,
      targetHandle: newIn,
    },
    {
      id: e2,
      source: node.id,
      target: edge.target,
      sourceHandle: newOut,
      targetHandle: inHandle,
    },
  ]
}

function isMainWire(edge: FlowEdge): boolean {
  return (edge.sourceHandle || 'stdout') !== 'error' && (edge.targetHandle || 'in') !== 'error'
}

/** Drop incident wires; if the node was 1-in/1-out, reconnect the neighbors. */
function detachAndHeal(edges: FlowEdge[], nodeId: string): FlowEdge[] {
  const rest = edges.filter((e) => e.source !== nodeId && e.target !== nodeId)
  const incoming = edges.filter((e) => e.target === nodeId && isMainWire(e))
  const outgoing = edges.filter((e) => e.source === nodeId && isMainWire(e))
  if (incoming.length !== 1 || outgoing.length !== 1) return rest
  const from = incoming[0]
  const to = outgoing[0]
  if (!from || !to || from.source === to.target) return rest
  const id = nextEdgeId(rest, `${from.source}->${to.target}`)
  return [
    ...rest,
    {
      id,
      source: from.source,
      target: to.target,
      sourceHandle: from.sourceHandle,
      targetHandle: to.targetHandle,
    },
  ]
}

/**
 * Splice a new block onto an existing edge: source → new → target.
 * Returns null when the edge/type cannot accept an insert.
 */
export function insertFlowNodeOnEdge(
  doc: FlowDocument,
  edgeId: string,
  type: FlowNodeType,
  position?: { x: number; y: number }
): { document: FlowDocument; nodeId: string } | null {
  if (isFlowBoundaryNodeType(type) || type === 'note') return null

  const edge = doc.edges.find((e) => e.id === edgeId)
  if (!edge) return null
  const source = doc.nodes.find((n) => n.id === edge.source)
  const target = doc.nodes.find((n) => n.id === edge.target)
  if (!source || !target) return null

  const created = ensureNodePorts(createFlowNode(type, { x: 0, y: 0 }))
  if ((created.data.inputs?.length ?? 0) === 0) return null
  const room = makeRoomOnEdge(
    doc.nodes,
    doc.edges,
    source.id,
    target.id,
    flowNodeWidth(created),
    position
  )
  created.position = room.position

  return {
    document: {
      ...doc,
      nodes: [...room.nodes, created],
      edges: spliceNodeBetween(doc.edges, edge, created, source, target),
      updatedAt: new Date().toISOString(),
    },
    nodeId: created.id,
  }
}

/**
 * Move an existing block onto a wire: detach it, optionally heal its old
 * chain, then splice source → node → target at `position`.
 */
export function moveFlowNodeOntoEdge(
  doc: FlowDocument,
  nodeId: string,
  edgeId: string,
  position?: { x: number; y: number }
): { document: FlowDocument; nodeId: string } | null {
  const node = doc.nodes.find((n) => n.id === nodeId)
  if (!node || isFlowBoundaryNodeType(node.type) || node.type === 'note') return null
  const edge = doc.edges.find((e) => e.id === edgeId)
  if (!edge || edge.source === nodeId || edge.target === nodeId) return null
  const source = doc.nodes.find((n) => n.id === edge.source)
  const target = doc.nodes.find((n) => n.id === edge.target)
  if (!source || !target) return null

  const ready = ensureNodePorts(node)
  const hasIn = ready.data.inputs?.some((p) => p.name !== 'error') ?? false
  const hasOut = ready.data.outputs?.some((p) => p.name !== 'error') ?? false
  if (!hasIn || !hasOut) return null

  const edges = detachAndHeal(doc.edges, nodeId)
  const liveEdge = edges.find((e) => e.id === edgeId)
  if (!liveEdge) return null

  const ignore = new Set([nodeId])
  const room = makeRoomOnEdge(
    doc.nodes,
    edges,
    source.id,
    target.id,
    flowNodeWidth(ready),
    position,
    ignore
  )
  const nodes = room.nodes.map((n) => (n.id === nodeId ? { ...n, position: room.position } : n))

  return {
    document: {
      ...doc,
      nodes,
      edges: spliceNodeBetween(edges, liveEdge, ready, source, target),
      updatedAt: new Date().toISOString(),
    },
    nodeId,
  }
}
