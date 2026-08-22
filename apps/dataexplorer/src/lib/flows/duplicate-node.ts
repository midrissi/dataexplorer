import { isFlowBoundaryNode } from './boundaries'
import { FLOW_INSERT_GAP, flowNodeWidth, makeRoomOnEdge } from './make-room'
import { BLOCK_ID_RE } from './ports'
import { queryOutputPorts } from './query-config'
import type { FlowDocument, FlowEdge, FlowNode, QueryConfig } from './types'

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

function uniqueCopyId(sourceId: string, taken: Set<string>): string {
  const stem = BLOCK_ID_RE.test(sourceId) ? sourceId.replace(/_copy\d*$/, '') : 'node'
  const candidates = [`${stem}_copy`, `${stem}_2`]
  for (const id of candidates) {
    if (BLOCK_ID_RE.test(id) && !taken.has(id)) return id
  }
  let n = 3
  let id = `${stem}_${n}`
  while (!BLOCK_ID_RE.test(id) || taken.has(id)) {
    n += 1
    id = `${stem}_${n}`
  }
  return id
}

function isMainOutgoing(edge: FlowEdge): boolean {
  return (edge.sourceHandle || 'stdout') !== 'error'
}

function placeBeside(source: FlowNode): { x: number; y: number } {
  return {
    x: source.position.x + flowNodeWidth(source) + FLOW_INSERT_GAP,
    y: source.position.y,
  }
}

/**
 * Clone a block and place the copy after the original.
 * With a single main outgoing wire, the copy is spliced onto that edge.
 */
export function duplicateFlowNode(
  doc: FlowDocument,
  nodeId: string
): { document: FlowDocument; nodeId: string } | null {
  const index = doc.nodes.findIndex((n) => n.id === nodeId)
  if (index < 0) return null
  const source = doc.nodes[index]
  if (!source || isFlowBoundaryNode(source)) return null

  const taken = new Set(doc.nodes.map((n) => n.id))
  const copy: FlowNode = structuredClone(source)
  copy.id = uniqueCopyId(source.id, taken)
  copy.data = {
    ...copy.data,
    breakpoint: undefined,
  }

  const outgoing = doc.edges.filter((e) => e.source === source.id && isMainOutgoing(e))
  const canSplice =
    outgoing.length === 1 &&
    (copy.data.inputs?.some((p) => p.name !== 'error') ?? false) &&
    (copy.data.outputs?.some((p) => p.name !== 'error') ?? copy.type !== 'note')

  const spliceEdge = canSplice ? outgoing[0] : undefined
  const spliceTarget = spliceEdge ? doc.nodes.find((n) => n.id === spliceEdge.target) : undefined

  let laidOut = doc.nodes
  if (spliceTarget) {
    const room = makeRoomOnEdge(
      doc.nodes,
      doc.edges,
      source.id,
      spliceTarget.id,
      flowNodeWidth(copy)
    )
    laidOut = room.nodes
    copy.position = room.position
  } else {
    copy.position = placeBeside(source)
  }

  const laidIndex = laidOut.findIndex((n) => n.id === nodeId)
  const insertAt = laidIndex >= 0 ? laidIndex + 1 : index + 1
  const nodes = [...laidOut.slice(0, insertAt), copy, ...laidOut.slice(insertAt)]

  let edges = doc.edges
  if (spliceEdge) {
    const remaining = doc.edges.filter((e) => e.id !== spliceEdge.id)
    const inHandle = spliceEdge.targetHandle ?? primaryTargetHandle(copy)
    const outHandle = spliceEdge.sourceHandle ?? primarySourceHandle(source)
    const copyOut = spliceEdge.sourceHandle ?? primarySourceHandle(copy)
    const e1 = nextEdgeId(remaining, `${source.id}->${copy.id}`)
    const e2 = nextEdgeId([...remaining, { id: e1 } as FlowEdge], spliceEdge.id)
    edges = [
      ...remaining,
      {
        id: e1,
        source: source.id,
        target: copy.id,
        sourceHandle: outHandle,
        targetHandle: primaryTargetHandle(copy),
      },
      {
        ...spliceEdge,
        id: e2,
        source: copy.id,
        sourceHandle: copyOut,
        targetHandle: inHandle,
      },
    ]
  }

  return {
    document: {
      ...doc,
      nodes,
      edges,
      updatedAt: new Date().toISOString(),
    },
    nodeId: copy.id,
  }
}
