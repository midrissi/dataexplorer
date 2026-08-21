import { defaultPortsForType } from './blocks/registry'
import type { FlowDocument, FlowEdge, FlowNode } from './types'

/** Start (`manual`) and End (`end`) — always on the canvas, never removable. */
export function isFlowBoundaryNode(node: Pick<FlowNode, 'type'>): boolean {
  return node.type === 'manual' || node.type === 'end'
}

export function isFlowBoundaryNodeType(type: string): boolean {
  return type === 'manual' || type === 'end'
}

function createStartNode(position = { x: 0, y: 0 }): FlowNode {
  const ports = defaultPortsForType('manual')
  return {
    id: 'start',
    type: 'manual',
    position,
    data: {
      name: 'Start',
      inputs: ports.inputs,
      outputs: ports.outputs,
      config: { inputs: [] },
    },
  }
}

function createEndNode(position = { x: 320, y: 0 }): FlowNode {
  const ports = defaultPortsForType('end')
  return {
    id: 'end',
    type: 'end',
    position,
    data: {
      name: 'End',
      inputs: ports.inputs,
      outputs: ports.outputs,
      config: {},
    },
  }
}

function nextEdgeId(edges: FlowEdge[]): string {
  const ids = new Set(edges.map((e) => e.id))
  let i = edges.length + 1
  let id = `e${i}`
  while (ids.has(id)) {
    i += 1
    id = `e${i}`
  }
  return id
}

function primaryOutHandle(node: FlowNode): string {
  const first = (node.data.outputs ?? []).find((p) => p.name !== 'error')
  return first?.name || 'stdout'
}

/**
 * Ensure Start + End exist and End has at least one incoming edge when the
 * graph has a wired chain (or Start → End for an empty flow).
 */
export function ensureFlowBoundaries(doc: FlowDocument): FlowDocument {
  let nodes = [...doc.nodes]
  let edges = [...doc.edges]

  const start = nodes.find((n) => n.type === 'manual')
  if (!start) {
    nodes = [createStartNode(), ...nodes]
  } else if (start.id !== 'start' && !nodes.some((n) => n.id === 'start')) {
    // Keep existing manual id; prefer canonical id only when free.
  }

  let end = nodes.find((n) => n.type === 'end')
  if (!end) {
    const startNode = nodes.find((n) => n.type === 'manual')
    const maxX = nodes.reduce((m, n) => Math.max(m, n.position.x), 0)
    end = createEndNode({
      x: Math.max(maxX + 280, (startNode?.position.x ?? 0) + 320),
      y: startNode?.position.y ?? 0,
    })
    nodes = [...nodes, end]
  }

  const endId = end.id
  const hasIncomingToEnd = edges.some((e) => e.target === endId)
  if (hasIncomingToEnd) {
    return { ...doc, nodes, edges }
  }

  const startNode = nodes.find((n) => n.type === 'manual')
  const nodeById = new Map(nodes.map((n) => [n.id, n]))

  // Prefer wiring terminals that currently have no outgoing main edge.
  const hasOutgoing = new Set(
    edges
      .filter((e) => {
        const src = nodeById.get(e.source)
        if (!src || src.type === 'end') return false
        const handle = e.sourceHandle || 'stdout'
        return handle !== 'error'
      })
      .map((e) => e.source)
  )

  const candidates = nodes.filter(
    (n) =>
      n.type !== 'end' &&
      n.type !== 'note' &&
      n.type !== 'manual' &&
      (n.data.outputs?.some((p) => p.name !== 'error') ?? true) &&
      !hasOutgoing.has(n.id)
  )

  const sources = candidates.length > 0 ? candidates : startNode ? [startNode] : []

  for (const src of sources) {
    const exists = edges.some((e) => e.source === src.id && e.target === endId)
    if (exists) continue
    edges = [
      ...edges,
      {
        id: nextEdgeId(edges),
        source: src.id,
        target: endId,
        sourceHandle: primaryOutHandle(src),
        targetHandle: 'in',
      },
    ]
  }

  return { ...doc, nodes, edges }
}
