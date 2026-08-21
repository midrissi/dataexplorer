import { isFlowBoundaryNodeType } from './boundaries'
import { createFlowNode } from './create-node'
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

  const mid = position ?? {
    x: (source.position.x + target.position.x) / 2,
    y: (source.position.y + target.position.y) / 2,
  }
  const created = ensureNodePorts(createFlowNode(type, mid))
  if ((created.data.inputs?.length ?? 0) === 0) return null

  const outHandle = edge.sourceHandle ?? primarySourceHandle(ensureNodePorts(source))
  const inHandle = edge.targetHandle ?? primaryTargetHandle(ensureNodePorts(target))
  const newOut = primarySourceHandle(created)
  const newIn = primaryTargetHandle(created)

  const remaining = doc.edges.filter((e) => e.id !== edgeId)
  const e1 = nextEdgeId(remaining, `${edgeId}_a`)
  const e2 = nextEdgeId([...remaining, { id: e1 } as FlowEdge], `${edgeId}_b`)

  const edges: FlowEdge[] = [
    ...remaining,
    {
      id: e1,
      source: edge.source,
      target: created.id,
      sourceHandle: outHandle,
      targetHandle: newIn,
    },
    {
      id: e2,
      source: created.id,
      target: edge.target,
      sourceHandle: newOut,
      targetHandle: inHandle,
    },
  ]

  return {
    document: {
      ...doc,
      nodes: [...doc.nodes, created],
      edges,
      updatedAt: new Date().toISOString(),
    },
    nodeId: created.id,
  }
}
