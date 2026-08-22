import type { Edge, Node } from '@xyflow/react'
import type { ElkNode } from 'elkjs/lib/elk-api'
import { getElk, terminateElkWorker } from '~/lib/dataclass-graph/elk'
import { estimateNoteNodeSize, noteTextFromNode } from './note-size'
import { ensureNodePorts } from './ports'
import { FLOW_SCHEMA_VERSION, type FlowDocument, type FlowNode, type FlowPort } from './types'

const NODE_MARGIN = 20
const FALLBACK_WIDTH = 240
const FALLBACK_HEIGHT = 96

type LayoutNodeData = {
  inputs?: FlowPort[]
  outputs?: FlowPort[]
}

function estimateNodeSize(node: FlowNode): { width: number; height: number } {
  if (node.type === 'note') return estimateNoteNodeSize(noteTextFromNode(node), node)
  const n = ensureNodePorts(node)
  const inputs = n.data.inputs?.length ?? 0
  const outputs = n.data.outputs?.length ?? 0
  const rows = Math.max(inputs, outputs, node.type === 'manual' || node.type === 'end' ? 1 : 0, 1)
  const isCompact = node.type === 'log'
  const hasBody = inputs > 0 || outputs > 0 || node.type === 'manual' || node.type === 'end'
  const header = isCompact ? 36 : 48
  const body = hasBody ? 16 + rows * 28 : 0
  return {
    width: isCompact ? 180 : 220,
    height: header + body,
  }
}

function sourcePortIndex(node: Node | undefined, handle: string | null | undefined): number {
  const outputs = ((node?.data ?? {}) as LayoutNodeData).outputs ?? []
  if (!outputs.length) return 0
  if (handle && handle !== 'default') {
    const idx = outputs.findIndex((p) => p.name === handle)
    return idx >= 0 ? idx : 0
  }
  return 0
}

/**
 * After ELK, reorder fan-out targets so their Y order matches source port order
 * (e.g. `item` above `done` → item's target above done's target). Prevents
 * bezier crossings between parallel branches from the same node.
 */
function uncrossFanOutTargets(
  nodes: Node[],
  edges: Edge[],
  positions: Map<string, { x: number; y: number }>
): void {
  for (const source of nodes) {
    const fan = edges.filter((e) => e.source === source.id)
    if (fan.length < 2) continue

    const byTarget = new Map<string, number>()
    for (const edge of fan) {
      const idx = sourcePortIndex(source, edge.sourceHandle)
      const prev = byTarget.get(edge.target)
      if (prev === undefined || idx < prev) byTarget.set(edge.target, idx)
    }
    if (byTarget.size < 2) continue
    // Same source port (e.g. two creates from stdout) — keep ELK's Y spacing.
    // Reassigning the sorted Y list by id stacked those siblings onto each other.
    if (new Set(byTarget.values()).size < 2) continue

    const targets = [...byTarget.entries()].map(([id, idx]) => ({
      id,
      idx,
      y: positions.get(id)?.y ?? 0,
    }))
    const sortedByPort = [...targets].sort((a, b) => a.idx - b.idx || a.id.localeCompare(b.id))
    const ys = targets.map((t) => t.y).sort((a, b) => a - b)

    sortedByPort.forEach((t, i) => {
      const pos = positions.get(t.id)
      const nextY = ys[i]
      if (!pos || nextY === undefined || pos.y === nextY) return
      positions.set(t.id, { x: pos.x, y: nextY })
    })
  }
}

/**
 * After ELK, nudge 1-in targets so their input port Y matches the source
 * output port. Maximizes straight edges on simple left→right chains.
 */
function alignPortsForStraightEdges(
  nodes: Node[],
  edges: Edge[],
  positions: Map<string, { x: number; y: number }>
): void {
  const nodeById = new Map(nodes.map((n) => [n.id, n]))
  const incoming = new Map<string, number>()
  for (const e of edges) {
    incoming.set(e.target, (incoming.get(e.target) ?? 0) + 1)
  }

  const oneInShare = new Map<string, number>()
  for (const e of edges) {
    if ((incoming.get(e.target) ?? 0) !== 1) continue
    const key = `${e.source}::${e.sourceHandle ?? ''}`
    oneInShare.set(key, (oneInShare.get(key) ?? 0) + 1)
  }

  const ordered = [...edges].sort((a, b) => {
    const ax = positions.get(a.source)?.x ?? 0
    const bx = positions.get(b.source)?.x ?? 0
    return ax - bx || a.id.localeCompare(b.id)
  })

  for (const edge of ordered) {
    if ((incoming.get(edge.target) ?? 0) !== 1) continue
    if ((oneInShare.get(`${edge.source}::${edge.sourceHandle ?? ''}`) ?? 0) > 1) continue
    const source = nodeById.get(edge.source)
    const target = nodeById.get(edge.target)
    const sp = positions.get(edge.source)
    const tp = positions.get(edge.target)
    if (!source || !target || !sp || !tp) continue

    const srcPortY = sp.y + estimateHandleOffsetY(source, 'out', edge.sourceHandle)
    const tgtPortY = tp.y + estimateHandleOffsetY(target, 'in', edge.targetHandle)
    const delta = srcPortY - tgtPortY
    if (Math.abs(delta) < 0.5 || Math.abs(delta) > 96) continue
    positions.set(edge.target, { x: tp.x, y: tp.y + delta })
  }
}

/** Rough handle center Y relative to node top (matches FlowCanvasNode row layout). */
function estimateHandleOffsetY(
  node: Node,
  side: 'in' | 'out',
  handle: string | null | undefined
): number {
  const data = (node.data ?? {}) as LayoutNodeData
  const ports = side === 'in' ? (data.inputs ?? []) : (data.outputs ?? [])
  let idx = 0
  if (handle && handle !== 'default') {
    const found = ports.findIndex((p) => p.name === handle)
    if (found >= 0) idx = found
  }
  const header = 44
  const bodyPad = 6
  const rowH = 20
  return header + bodyPad + idx * rowH + rowH / 2
}

/** Layered left→right layout for flow canvas nodes (edges prefer straight when aligned). */
export async function layoutFlowElements(nodes: Node[], edges: Edge[]): Promise<Node[]> {
  if (nodes.length === 0) return nodes

  const elkNodes = nodes.map((node) => {
    const data = (node.data ?? {}) as LayoutNodeData
    const inputs = data.inputs ?? []
    const outputs = data.outputs ?? []
    const width =
      Math.max(node.measured?.width ?? node.width ?? FALLBACK_WIDTH, 140) + NODE_MARGIN * 2
    const height =
      Math.max(node.measured?.height ?? node.height ?? FALLBACK_HEIGHT, 56) + NODE_MARGIN * 2

    const ports: Array<{
      id: string
      width: number
      height: number
      layoutOptions: Record<string, string>
    }> = []

    inputs.forEach((port, i) => {
      ports.push({
        id: `${node.id}:in:${port.name}`,
        width: 0,
        height: 0,
        layoutOptions: {
          'elk.port.side': 'WEST',
          'elk.port.index': String(i),
        },
      })
    })
    outputs.forEach((port, i) => {
      ports.push({
        id: `${node.id}:out:${port.name}`,
        width: 0,
        height: 0,
        layoutOptions: {
          'elk.port.side': 'EAST',
          'elk.port.index': String(i),
        },
      })
    })

    return {
      id: node.id,
      width,
      height,
      ...(ports.length > 0
        ? {
            ports,
            layoutOptions: {
              // FIXED_ORDER keeps east/west sides and port index order for crossing min.
              'elk.portConstraints': 'FIXED_ORDER',
            },
          }
        : {}),
    }
  })

  const nodeById = new Map(nodes.map((n) => [n.id, n]))

  const elkEdges = edges.map((edge) => {
    // When nodes declare FIXED_ORDER ports, ELK requires edges to attach to a
    // port id — not the bare node id. Default to the first in/out port (same
    // convention as the runner / React Flow).
    const sourceData = (nodeById.get(edge.source)?.data ?? {}) as LayoutNodeData
    const targetData = (nodeById.get(edge.target)?.data ?? {}) as LayoutNodeData
    const sourceHandle =
      edge.sourceHandle && edge.sourceHandle !== 'default'
        ? edge.sourceHandle
        : sourceData.outputs?.[0]?.name
    const targetHandle =
      edge.targetHandle && edge.targetHandle !== 'default'
        ? edge.targetHandle
        : targetData.inputs?.[0]?.name
    const sourcePort = sourceHandle ? `${edge.source}:out:${sourceHandle}` : edge.source
    const targetPort = targetHandle ? `${edge.target}:in:${targetHandle}` : edge.target
    return {
      id: edge.id,
      sources: [sourcePort],
      targets: [targetPort],
    }
  })

  const elkPositions = await layoutWithElk(nodes, elkNodes, elkEdges)
  if (!elkPositions) {
    return layoutRfNodesHorizontal(nodes, edges)
  }

  uncrossFanOutTargets(nodes, edges, elkPositions)
  alignPortsForStraightEdges(nodes, edges, elkPositions)
  return applyPositions(nodes, elkPositions)
}

const ELK_LAYOUT_TIMEOUT_MS = 4000

async function layoutWithElk(
  nodes: Node[],
  elkNodes: ElkNode[],
  elkEdges: Array<{ id: string; sources: string[]; targets: string[] }>
): Promise<Map<string, { x: number; y: number }> | null> {
  try {
    const layoutedGraph = await Promise.race([
      getElk().layout({
        id: 'flows-root',
        layoutOptions: {
          'elk.algorithm': 'layered',
          'elk.direction': 'RIGHT',
          'elk.edgeRouting': 'ORTHOGONAL',
          'elk.separateConnectedComponents': 'true',
          'elk.spacing.nodeNode': '48',
          'elk.spacing.componentComponent': '64',
          'elk.layered.spacing.nodeNodeBetweenLayers': '80',
          'elk.layered.spacing.edgeNodeBetweenLayers': '40',
          'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX',
          'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
          'elk.layered.thoroughness': '7',
        },
        children: elkNodes,
        edges: elkEdges,
      }),
      new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('elk-timeout')), ELK_LAYOUT_TIMEOUT_MS)
      }),
    ])

    const byId = new Map((layoutedGraph.children ?? []).map((n) => [n.id, n]))
    const placed = nodes.filter((n) => byId.get(n.id)?.x != null)
    if (placed.length === 0) return null

    const positions = new Map<string, { x: number; y: number }>()
    for (const node of nodes) {
      const elkNode = byId.get(node.id)
      positions.set(node.id, {
        x: (elkNode?.x ?? node.position.x) + (elkNode ? NODE_MARGIN : 0),
        y: (elkNode?.y ?? node.position.y) + (elkNode ? NODE_MARGIN : 0),
      })
    }
    return positions
  } catch {
    terminateElkWorker()
    return null
  }
}

function applyPositions(nodes: Node[], positions: Map<string, { x: number; y: number }>): Node[] {
  return nodes.map((node) => {
    const next = positions.get(node.id)
    if (!next) return node
    return { ...node, position: next }
  })
}

const HORIZONTAL_COL_GAP = 280
const HORIZONTAL_ROW_GAP = 130

/**
 * Synchronous left→right layered layout (no ELK). Used for templates so create
 * never waits on the worker and edges stay horizontal by default.
 *
 * Annotation / orphan nodes (no edges — typically notes) keep their author
 * offset relative to the primary root so they are not stacked on top of Start.
 */
export function layoutFlowDocumentHorizontal(doc: FlowDocument): FlowDocument {
  if (doc.nodes.length === 0) return doc

  const nodes = doc.nodes.map((n) => ensureNodePorts(n))
  const originalPos = new Map(nodes.map((n) => [n.id, { ...n.position }]))

  const wired = new Set<string>()
  for (const e of doc.edges) {
    wired.add(e.source)
    wired.add(e.target)
  }

  const outs = new Map<string, string[]>()
  const indeg = new Map<string, number>()
  for (const n of nodes) {
    if (!wired.has(n.id)) continue
    outs.set(n.id, [])
    indeg.set(n.id, 0)
  }
  for (const e of doc.edges) {
    if (!outs.has(e.source) || !indeg.has(e.target)) continue
    outs.get(e.source)?.push(e.target)
    indeg.set(e.target, (indeg.get(e.target) ?? 0) + 1)
  }

  const wiredNodes = nodes.filter((n) => wired.has(n.id))
  const layer = new Map<string, number>()
  const indegWork = new Map(indeg)
  const queue = wiredNodes.filter((n) => (indeg.get(n.id) ?? 0) === 0).map((n) => n.id)
  for (const id of queue) layer.set(id, 0)

  const order: string[] = []
  const seen = new Set<string>()
  while (queue.length > 0) {
    const id = queue.shift()
    if (!id || seen.has(id)) continue
    seen.add(id)
    order.push(id)
    const L = layer.get(id) ?? 0
    for (const target of outs.get(id) ?? []) {
      layer.set(target, Math.max(layer.get(target) ?? 0, L + 1))
      const next = (indegWork.get(target) ?? 1) - 1
      indegWork.set(target, next)
      if (next === 0) queue.push(target)
    }
  }
  for (const n of wiredNodes) {
    if (!seen.has(n.id)) {
      layer.set(n.id, 0)
      order.push(n.id)
    }
  }

  const byLayer = new Map<number, string[]>()
  for (const id of order) {
    const L = layer.get(id) ?? 0
    const list = byLayer.get(L) ?? []
    list.push(id)
    byLayer.set(L, list)
  }

  const nodeById = new Map(nodes.map((n) => [n.id, n]))
  const portRank = (targetId: string): number => {
    let best = Number.POSITIVE_INFINITY
    for (const e of doc.edges) {
      if (e.target !== targetId) continue
      const source = nodeById.get(e.source)
      const outputs = source?.data.outputs ?? []
      const handle =
        e.sourceHandle && e.sourceHandle !== 'default' ? e.sourceHandle : outputs[0]?.name
      const idx = handle ? outputs.findIndex((p) => p.name === handle) : 0
      best = Math.min(best, idx >= 0 ? idx : 0)
    }
    return Number.isFinite(best) ? best : 0
  }

  const pos = new Map<string, { x: number; y: number }>()
  for (const [L, ids] of byLayer) {
    const sorted = [...ids].sort((a, b) => portRank(a) - portRank(b) || a.localeCompare(b))
    sorted.forEach((id, row) => {
      const y = (row - (sorted.length - 1) / 2) * HORIZONTAL_ROW_GAP
      pos.set(id, { x: L * HORIZONTAL_COL_GAP, y })
    })
  }

  // Park disconnected nodes (notes, etc.) using the template's offset from the root.
  const rootId =
    wiredNodes.find((n) => (indeg.get(n.id) ?? 0) === 0)?.id ?? wiredNodes[0]?.id ?? null
  const rootOrig = rootId ? originalPos.get(rootId) : null
  const rootLaid = rootId ? pos.get(rootId) : null

  for (const n of nodes) {
    if (wired.has(n.id)) continue
    const orig = originalPos.get(n.id)
    if (!orig) continue
    if (rootOrig && rootLaid) {
      pos.set(n.id, {
        x: rootLaid.x + (orig.x - rootOrig.x),
        y: rootLaid.y + (orig.y - rootOrig.y),
      })
    } else {
      pos.set(n.id, orig)
    }
  }

  return {
    ...doc,
    nodes: nodes.map((n) => ({
      ...n,
      position: pos.get(n.id) ?? n.position,
    })),
  }
}

/** Layer RF canvas nodes with the same left→right layout used for templates. */
export function layoutRfNodesHorizontal(nodes: Node[], edges: Edge[]): Node[] {
  if (nodes.length === 0) return nodes
  const doc: FlowDocument = {
    schemaVersion: FLOW_SCHEMA_VERSION,
    id: 'layout',
    name: 'layout',
    updatedAt: '',
    nodes: nodes.map((n) => {
      const data = (n.data ?? {}) as LayoutNodeData & { nodeType?: string; name?: string }
      const type = (data.nodeType ?? 'log') as FlowNode['type']
      return {
        id: n.id,
        type,
        position: { ...n.position },
        data: {
          name: data.name ?? n.id,
          inputs: data.inputs,
          outputs: data.outputs,
          config: {},
        },
      }
    }),
    edges: edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      sourceHandle: e.sourceHandle ?? null,
      targetHandle: e.targetHandle ?? null,
    })),
  }
  const laid = layoutFlowDocumentHorizontal(doc)
  const pos = new Map(laid.nodes.map((n) => [n.id, n.position]))
  return applyPositions(nodes, pos)
}

/** Apply the canvas auto-organize layout to a flow document (e.g. templates). */
export async function layoutFlowDocument(doc: FlowDocument): Promise<FlowDocument> {
  if (doc.nodes.length === 0) return doc

  const normalizedNodes = doc.nodes.map((raw) => ensureNodePorts(raw))

  const rfNodes: Node[] = normalizedNodes.map((n) => {
    const size = estimateNodeSize(n)
    return {
      id: n.id,
      type: 'flowNode',
      position: { ...n.position },
      width: size.width,
      height: size.height,
      measured: { width: size.width, height: size.height },
      data: {
        nodeType: n.type,
        inputs: n.data.inputs,
        outputs: n.data.outputs,
      },
    }
  })

  const rfEdges: Edge[] = doc.edges.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    sourceHandle: e.sourceHandle ?? undefined,
    targetHandle: e.targetHandle ?? undefined,
  }))

  const layouted = await layoutFlowElements(rfNodes, rfEdges)
  const posById = new Map(layouted.map((n) => [n.id, n.position]))

  return {
    ...doc,
    nodes: normalizedNodes.map((n) => ({
      ...n,
      position: posById.get(n.id) ?? n.position,
    })),
  }
}
