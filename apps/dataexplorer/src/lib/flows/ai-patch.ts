import { normalizeAiNodeConfig } from './ai-config-normalize'
import { isExecutableFlowNodeType, isFlowBlockRegistered } from './blocks/registry'
import { ensureFlowBoundaries, isFlowBoundaryNode } from './boundaries'
import { createFlowNode } from './create-node'
import { parseFlowDocument } from './document'
import { sortFlowNodesByLinkOrder } from './outline-order'
import { ensureNodePorts } from './ports'
import { queryOutputPorts } from './query-config'
import type { FlowDocument, FlowEdge, FlowNode, QueryConfig } from './types'

export type FlowOutline = {
  id: string
  name: string
  nodes: Array<{ id: string; type: string; name: string }>
  edges: Array<{
    source: string
    target: string
    sourceHandle: string | null
    targetHandle: string | null
  }>
}

export function summarizeFlowDocument(doc: FlowDocument): FlowOutline {
  return {
    id: doc.id,
    name: doc.name,
    nodes: doc.nodes.map((n) => ({ id: n.id, type: n.type, name: n.data.name })),
    edges: doc.edges.map((e) => ({
      source: e.source,
      target: e.target,
      sourceHandle: e.sourceHandle ?? null,
      targetHandle: e.targetHandle ?? null,
    })),
  }
}

function wiredNodeIds(doc: FlowDocument): Set<string> {
  const wired = new Set<string>()
  for (const e of doc.edges) {
    wired.add(e.source)
    wired.add(e.target)
  }
  return wired
}

/** Last executable node on the wired chain before End (orphans / End ignored). */
export function lastLinkedNodeId(doc: FlowDocument): string | null {
  const wired = wiredNodeIds(doc)
  const ordered = sortFlowNodesByLinkOrder(doc.nodes, doc.edges)
  const linked = ordered.filter(
    (n) =>
      wired.has(n.id) && isExecutableFlowNodeType(n.type) && n.type !== 'end' && n.type !== 'manual'
  )
  if (linked.length > 0) return linked[linked.length - 1]?.id ?? null
  const executable = ordered.filter(
    (n) => isExecutableFlowNodeType(n.type) && n.type !== 'end' && n.type !== 'manual'
  )
  return executable[executable.length - 1]?.id ?? null
}

function isLastSentinel(value: string | undefined): boolean {
  // Keep `$end` as a sentinel; bare `end` is the fixed End node id.
  return value === '$last' || value === 'last' || value === '$end'
}

function isBeforeLastSentinel(value: string | undefined): boolean {
  return value === '$beforeLast' || value === 'beforeLast' || value === '$before_last'
}

function isMainSourceHandle(handle: string | null | undefined): boolean {
  return !handle || handle === 'stdout' || handle === 'default'
}

/** Primary data out handle for wiring (query uses dataclass port, not stdout). */
function primarySourceHandle(node: FlowNode): string {
  if (node.type === 'query') {
    const ports = queryOutputPorts((node.data.config ?? {}) as QueryConfig)
    return ports[0]?.name || 'stdout'
  }
  const outputs = node.data.outputs ?? []
  const first = outputs.find((p) => p.name !== 'error')
  return first?.name || 'stdout'
}

export type FlowPatchInsert = {
  type: string
  id?: string
  name?: string
  config?: Record<string, unknown>
  beforeNodeId?: string
  afterNodeId?: string
}

export type FlowPatchConnect = {
  source: string
  target: string
  sourceHandle?: string
  targetHandle?: string
}

export type FlowPatchDisconnect = {
  source: string
  target: string
  sourceHandle?: string
  targetHandle?: string
}

export type FlowPatch = {
  insert?: FlowPatchInsert[]
  remove?: string[]
  connect?: FlowPatchConnect[]
  disconnect?: FlowPatchDisconnect[]
  setConfig?: Array<{ nodeId: string; config: Record<string, unknown> }>
}

export type ApplyFlowPatchResult =
  | { ok: true; document: FlowDocument; summary: string }
  | { ok: false; error: string }

function uniqueNodeId(prefix: string, existing: Set<string>): string {
  const cleaned = prefix.replace(/[^A-Za-z0-9_]/g, '_')
  const base = /^[A-Za-z_]/.test(cleaned) ? cleaned : `n_${cleaned}`
  if (!existing.has(base)) return base
  let i = 2
  let id = `${base}_${i}`
  while (existing.has(id)) {
    i += 1
    id = `${base}_${i}`
  }
  return id
}

/** Stable id-ish slug from a display name or free-form ref. */
export function slugNodeRef(value: string): string {
  const cleaned = value
    .trim()
    .replace(/[^A-Za-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
  const base = cleaned.replace(/[^A-Za-z0-9_]/g, '_') || 'node'
  return /^[A-Za-z_]/.test(base) ? base : `n_${base}`
}

/**
 * Resolve a connect/remove/setConfig ref to a node.
 * Accepts node id, exact display name, or a slug of the display name
 * (models often pass "For Each Employee" after inserting with that name).
 */
export function resolveNodeRef(nodes: FlowNode[], ref: string): FlowNode | undefined {
  const raw = ref.trim()
  if (!raw) return undefined
  const byId = nodes.find((n) => n.id === raw)
  if (byId) return byId
  const byName = nodes.find((n) => n.data.name === raw)
  if (byName) return byName
  const lower = raw.toLowerCase()
  const byNameCi = nodes.find((n) => n.data.name.toLowerCase() === lower)
  if (byNameCi) return byNameCi
  const slug = slugNodeRef(raw)
  return nodes.find((n) => n.id === slug || slugNodeRef(n.data.name) === slug)
}

function nextEdgeId(existing: Set<string>): string {
  let i = existing.size + 1
  let id = `e${i}`
  while (existing.has(id)) {
    i += 1
    id = `e${i}`
  }
  return id
}

function resolveAnchor(
  doc: FlowDocument,
  raw: string | undefined
): { id: string; node: FlowNode } | { error: string } | null {
  if (!raw) return null
  if (isLastSentinel(raw)) {
    const id = lastLinkedNodeId(doc)
    if (!id) return { error: 'No linked node to use as $last' }
    const node = doc.nodes.find((n) => n.id === id)
    if (!node) return { error: `Anchor node not found: ${id}` }
    return { id, node }
  }
  if (isBeforeLastSentinel(raw)) {
    return { error: `Anchor node not found: ${raw}` }
  }
  const node = resolveNodeRef(doc.nodes, raw)
  if (!node) return { error: `Anchor node not found: ${raw}` }
  return { id: node.id, node }
}

/** Prefer splice-before; fall back to after Start when the chain has no predecessor. */
function resolveBeforeLastInsertMode(doc: FlowDocument): {
  beforeNodeId?: string
  afterNodeId?: string
} {
  const end = doc.nodes.find((n) => n.type === 'end')
  if (end && doc.edges.some((e) => e.target === end.id)) {
    return { beforeNodeId: end.id }
  }
  const lastId = lastLinkedNodeId(doc)
  if (!lastId) return {}
  const last = doc.nodes.find((n) => n.id === lastId)
  const hasIncoming = doc.edges.some((e) => e.target === lastId)
  if (!hasIncoming || last?.type === 'manual') return { afterNodeId: lastId }
  return { beforeNodeId: lastId }
}

/** Append into the run chain immediately before End when present. */
function resolveAppendToChain(doc: FlowDocument): { beforeNodeId?: string; afterNodeId?: string } {
  const end = doc.nodes.find((n) => n.type === 'end')
  if (end && doc.edges.some((e) => e.target === end.id)) {
    return { beforeNodeId: end.id }
  }
  const lastId = lastLinkedNodeId(doc)
  if (lastId) return { afterNodeId: lastId }
  const start =
    doc.nodes.find((n) => n.id === 'start') ?? doc.nodes.find((n) => n.type === 'manual')
  return start ? { afterNodeId: start.id } : {}
}

function primaryTargetHandle(node: FlowNode): string {
  const inputs = node.data.inputs ?? []
  const first = inputs.find((p) => p.name !== 'error')
  return first?.name || 'in'
}

function hasInputPort(node: FlowNode): boolean {
  return (node.data.inputs?.length ?? 0) > 0
}

/**
 * Ensure every input-bearing executable node is reachable from a Start (manual) node.
 * Links each unreachable component root to the preferred Start's primary out.
 */
export function ensureFlowTriggerConnectivity(doc: FlowDocument): FlowDocument {
  const nodes = doc.nodes.map((n) => ensureNodePorts(n))
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const edges = [...doc.edges]

  const starts = nodes.filter((n) => n.type === 'manual')
  if (starts.length === 0) return { ...doc, nodes, edges }

  const startNode = byId.get('start') ?? starts[0]
  if (!startNode) return { ...doc, nodes, edges }

  const outgoing = new Map<string, string[]>()
  const incoming = new Map<string, string[]>()
  for (const n of nodes) {
    outgoing.set(n.id, [])
    incoming.set(n.id, [])
  }
  for (const e of edges) {
    if (!byId.has(e.source) || !byId.has(e.target) || e.source === e.target) continue
    outgoing.get(e.source)?.push(e.target)
    incoming.get(e.target)?.push(e.source)
  }

  const reachable = new Set<string>()
  const queue = starts.map((s) => s.id)
  for (const id of queue) reachable.add(id)
  while (queue.length > 0) {
    const id = queue.shift()
    if (!id) continue
    for (const target of outgoing.get(id) ?? []) {
      if (reachable.has(target)) continue
      reachable.add(target)
      queue.push(target)
    }
  }

  const unreachableExecutable = nodes.filter(
    (n) =>
      n.type !== 'manual' &&
      n.type !== 'end' &&
      isExecutableFlowNodeType(n.type) &&
      hasInputPort(n) &&
      !reachable.has(n.id)
  )
  if (unreachableExecutable.length === 0) return { ...doc, nodes, edges }

  const unreachableIds = new Set(unreachableExecutable.map((n) => n.id))
  const roots = unreachableExecutable.filter((n) => {
    const preds = incoming.get(n.id) ?? []
    return !preds.some((src) => unreachableIds.has(src))
  })

  const edgeIds = new Set(edges.map((e) => e.id))
  const sourceHandle = primarySourceHandle(startNode)
  for (const root of roots) {
    if (!hasInputPort(root)) continue
    const targetHandle = primaryTargetHandle(root)
    const exists = edges.some(
      (e) =>
        e.source === startNode.id &&
        e.target === root.id &&
        (e.sourceHandle ?? 'stdout') === sourceHandle &&
        (e.targetHandle ?? 'in') === targetHandle
    )
    if (exists) continue
    const id = nextEdgeId(edgeIds)
    edgeIds.add(id)
    edges.push({
      id,
      source: startNode.id,
      target: root.id,
      sourceHandle,
      targetHandle,
    })
  }

  return { ...doc, nodes, edges }
}

function insertNode(doc: FlowDocument, item: FlowPatchInsert): ApplyFlowPatchResult {
  if (!isFlowBlockRegistered(item.type)) {
    return { ok: false, error: `Unknown block type: ${item.type}` }
  }
  if (item.type === 'manual' || item.type === 'end') {
    return { ok: false, error: 'Start and End are fixed on every flow — do not insert them' }
  }

  let beforeSpec = item.beforeNodeId
  let afterSpec = item.afterNodeId
  if (isBeforeLastSentinel(beforeSpec) && !afterSpec) {
    // Splice immediately before the final linked block (e.g. timing before log).
    const mode = resolveBeforeLastInsertMode(doc)
    beforeSpec = mode.beforeNodeId
    afterSpec = mode.afterNodeId
  } else if (isLastSentinel(beforeSpec) || isLastSentinel(afterSpec)) {
    // "$last" / "$end" insert into the chain before End (or after last when no End).
    const mode = resolveAppendToChain(doc)
    beforeSpec = mode.beforeNodeId
    afterSpec = mode.afterNodeId
  } else if (isExecutableFlowNodeType(item.type) && !beforeSpec && !afterSpec) {
    // Insert into the run chain (append), not as a floating orphan.
    const mode = resolveAppendToChain(doc)
    beforeSpec = mode.beforeNodeId
    afterSpec = mode.afterNodeId
  }

  const before = resolveAnchor(doc, beforeSpec)
  if (before && 'error' in before) return { ok: false, error: before.error }
  const after = resolveAnchor(doc, afterSpec)
  if (after && 'error' in after) return { ok: false, error: after.error }

  const ids = new Set(doc.nodes.map((n) => n.id))
  const requested = item.id?.trim()
  const idPrefix = requested || (item.name?.trim() ? slugNodeRef(item.name) : item.type)
  const id = requested && !ids.has(requested) ? requested : uniqueNodeId(idPrefix, ids)
  const anchor = before?.node ?? after?.node
  const position = anchor
    ? {
        x: anchor.position.x + (before ? 0 : 80),
        y: anchor.position.y + (before ? 80 : 0),
      }
    : { x: 80, y: 80 }

  const created = createFlowNode(item.type, position)
  const mergedConfig = item.config
    ? normalizeAiNodeConfig(item.type, { ...created.data.config, ...item.config })
    : created.data.config
  const node = ensureNodePorts({
    ...created,
    id,
    data: {
      ...created.data,
      name: item.name ?? created.data.name,
      config: mergedConfig ?? {},
    },
  })

  const nodes = [...doc.nodes, node]
  let edges = [...doc.edges]
  const edgeIds = new Set(edges.map((e) => e.id))
  const shouldWire = isExecutableFlowNodeType(item.type)

  if (shouldWire && before) {
    edges = edges.map((e) => (e.target === before.id ? { ...e, target: id } : e))
    const eid = nextEdgeId(edgeIds)
    edgeIds.add(eid)
    edges.push({
      id: eid,
      source: id,
      target: before.id,
      sourceHandle: primarySourceHandle(node),
      targetHandle: 'in',
    })
  } else if (shouldWire && after) {
    const afterNode = ensureNodePorts(after.node)
    const afterHandle = primarySourceHandle(afterNode)
    const outgoing = edges.filter(
      (e) =>
        e.source === after.id &&
        (isMainSourceHandle(e.sourceHandle) || e.sourceHandle === afterHandle)
    )
    edges = edges.filter(
      (e) =>
        !(
          e.source === after.id &&
          (isMainSourceHandle(e.sourceHandle) || e.sourceHandle === afterHandle)
        )
    )
    const eid = nextEdgeId(edgeIds)
    edgeIds.add(eid)
    edges.push({
      id: eid,
      source: after.id,
      target: id,
      sourceHandle: afterHandle,
      targetHandle: 'in',
    })
    for (const e of outgoing) {
      const nid = nextEdgeId(edgeIds)
      edgeIds.add(nid)
      edges.push({
        ...e,
        id: nid,
        source: id,
        sourceHandle: primarySourceHandle(node),
      })
    }
  }

  return {
    ok: true,
    document: { ...doc, nodes, edges },
    summary: `inserted ${item.type} as ${id}`,
  }
}

function sameDisconnect(edge: FlowEdge, spec: FlowPatchDisconnect): boolean {
  if (edge.source !== spec.source || edge.target !== spec.target) return false
  if (spec.sourceHandle != null && (edge.sourceHandle ?? 'stdout') !== spec.sourceHandle) {
    return false
  }
  if (spec.targetHandle != null && (edge.targetHandle ?? 'in') !== spec.targetHandle) {
    return false
  }
  return true
}

export function applyFlowPatch(doc: FlowDocument, patch: FlowPatch): ApplyFlowPatchResult {
  let next = doc
  const lines: string[] = []

  for (const item of patch.insert ?? []) {
    const result = insertNode(next, item)
    if (!result.ok) return result
    next = result.document
    lines.push(result.summary)
  }

  if (patch.remove && patch.remove.length > 0) {
    const removeIds: string[] = []
    for (const ref of patch.remove) {
      const node = resolveNodeRef(next.nodes, ref)
      if (!node) {
        return { ok: false, error: `Cannot remove missing node(s): ${ref}` }
      }
      if (isFlowBoundaryNode(node)) {
        return { ok: false, error: `Cannot remove Start/End node: ${node.id}` }
      }
      removeIds.push(node.id)
    }
    const remove = new Set(removeIds)
    next = {
      ...next,
      nodes: next.nodes.filter((n) => !remove.has(n.id)),
      edges: next.edges.filter((e) => !remove.has(e.source) && !remove.has(e.target)),
    }
    lines.push(`removed ${[...remove].join(', ')}`)
  }

  if (patch.disconnect && patch.disconnect.length > 0) {
    const before = next.edges.length
    const resolvedSpecs = patch.disconnect.map((spec) => {
      const source = resolveNodeRef(next.nodes, spec.source)
      const target = resolveNodeRef(next.nodes, spec.target)
      return {
        ...spec,
        source: source?.id ?? spec.source,
        target: target?.id ?? spec.target,
      }
    })
    next = {
      ...next,
      edges: next.edges.filter((e) => !resolvedSpecs.some((spec) => sameDisconnect(e, spec))),
    }
    lines.push(`disconnected ${before - next.edges.length} edge(s)`)
  }

  if (patch.connect && patch.connect.length > 0) {
    const edgeIds = new Set(next.edges.map((e) => e.id))
    const added: FlowEdge[] = []
    for (const spec of patch.connect) {
      const sourceNode = resolveNodeRef(next.nodes, spec.source)
      if (!sourceNode) {
        return { ok: false, error: `Connect source not found: ${spec.source}` }
      }
      const targetNode = resolveNodeRef(next.nodes, spec.target)
      if (!targetNode) {
        return { ok: false, error: `Connect target not found: ${spec.target}` }
      }
      const sourceHandle = spec.sourceHandle ?? primarySourceHandle(ensureNodePorts(sourceNode))
      const targetHandle = spec.targetHandle ?? 'in'
      const exists = next.edges.some(
        (e) =>
          e.source === sourceNode.id &&
          e.target === targetNode.id &&
          (e.sourceHandle ?? 'stdout') === sourceHandle &&
          (e.targetHandle ?? 'in') === targetHandle
      )
      if (exists) continue
      const id = nextEdgeId(edgeIds)
      edgeIds.add(id)
      added.push({
        id,
        source: sourceNode.id,
        target: targetNode.id,
        sourceHandle,
        targetHandle,
      })
    }
    next = { ...next, edges: [...next.edges, ...added] }
    lines.push(`connected ${added.length} edge(s)`)
  }

  if (patch.setConfig && patch.setConfig.length > 0) {
    const nodes = [...next.nodes]
    let edges = [...next.edges]
    for (const item of patch.setConfig) {
      const found = resolveNodeRef(nodes, item.nodeId)
      const idx = found ? nodes.findIndex((n) => n.id === found.id) : -1
      if (idx < 0) return { ok: false, error: `Config target not found: ${item.nodeId}` }
      const node = nodes[idx]
      if (!node) return { ok: false, error: `Config target not found: ${item.nodeId}` }
      const updated = ensureNodePorts({
        ...node,
        data: {
          ...node.data,
          config:
            normalizeAiNodeConfig(node.type, { ...node.data.config, ...item.config }) ??
            node.data.config,
        },
      })
      nodes[idx] = updated
      // Query ports rename with dataClass — rewrite legacy stdout edges from this node.
      if (updated.type === 'query') {
        const handle = primarySourceHandle(updated)
        edges = edges.map((e) =>
          e.source === updated.id && isMainSourceHandle(e.sourceHandle)
            ? { ...e, sourceHandle: handle }
            : e
        )
      }
    }
    next = { ...next, nodes, edges }
    lines.push(`updated config on ${patch.setConfig.map((c) => c.nodeId).join(', ')}`)
  }

  if (lines.length === 0) {
    return { ok: false, error: 'Patch is empty' }
  }

  return {
    ok: true,
    document: ensureFlowBoundaries(ensureFlowTriggerConnectivity(next)),
    summary: lines.join('; '),
  }
}

export function parseReplaceDocument(input: unknown): ApplyFlowPatchResult {
  const parsed = parseFlowDocument(input)
  if (!parsed.ok) return { ok: false, error: parsed.error }
  const document: FlowDocument = {
    ...parsed.document,
    nodes: parsed.document.nodes.map((node) => ({
      ...node,
      data: {
        ...node.data,
        config: normalizeAiNodeConfig(node.type, node.data.config ?? {}) ?? node.data.config,
      },
    })),
  }
  return {
    ok: true,
    document: ensureFlowBoundaries(ensureFlowTriggerConnectivity(document)),
    summary: `replace ${document.id}`,
  }
}
