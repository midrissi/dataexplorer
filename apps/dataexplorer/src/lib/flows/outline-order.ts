import type { FlowEdge, FlowNode, FlowPort } from './types'

function portIndex(outputs: FlowPort[] | undefined, handle: string | null | undefined): number {
  if (!handle || handle === 'default') return 0
  const idx = outputs?.findIndex((p) => p.name === handle) ?? -1
  return idx >= 0 ? idx : 0
}

/**
 * Order blocks by how they are wired: unlinked orphans first (document order),
 * then Start (manual) and each target along outgoing edges (source-port order).
 * Other connected chains follow.
 */
export function sortFlowNodesByLinkOrder(nodes: FlowNode[], edges: FlowEdge[]): FlowNode[] {
  if (nodes.length <= 1) return [...nodes]

  const byId = new Map(nodes.map((n) => [n.id, n]))
  const known = new Set(byId.keys())
  const outgoing = new Map<string, FlowEdge[]>()
  const indeg = new Map<string, number>()
  for (const n of nodes) {
    outgoing.set(n.id, [])
    indeg.set(n.id, 0)
  }

  const wired = new Set<string>()
  for (const edge of edges) {
    if (!known.has(edge.source) || !known.has(edge.target) || edge.source === edge.target) continue
    outgoing.get(edge.source)?.push(edge)
    indeg.set(edge.target, (indeg.get(edge.target) ?? 0) + 1)
    wired.add(edge.source)
    wired.add(edge.target)
  }

  for (const [sourceId, list] of outgoing) {
    const outputs = byId.get(sourceId)?.data.outputs
    list.sort(
      (a, b) =>
        portIndex(outputs, a.sourceHandle) - portIndex(outputs, b.sourceHandle) ||
        a.id.localeCompare(b.id)
    )
  }

  const queued = new Set<string>()
  const queue: string[] = []
  const enqueue = (id: string) => {
    if (!known.has(id) || queued.has(id)) return
    queued.add(id)
    queue.push(id)
  }

  const emitted = new Set<string>()
  const order: string[] = []
  const remaining = new Map(indeg)

  const drain = () => {
    while (queue.length > 0) {
      const id = queue.shift()
      if (!id || emitted.has(id)) continue
      emitted.add(id)
      order.push(id)
      for (const edge of outgoing.get(id) ?? []) {
        const next = (remaining.get(edge.target) ?? 1) - 1
        remaining.set(edge.target, next)
        if (next <= 0) enqueue(edge.target)
      }
    }
  }

  for (const n of nodes) {
    if (n.type === 'manual' && wired.has(n.id)) enqueue(n.id)
  }
  drain()

  for (const n of nodes) {
    if (wired.has(n.id) && (remaining.get(n.id) ?? 0) === 0) enqueue(n.id)
  }
  drain()

  for (const n of nodes) {
    if (wired.has(n.id) && !emitted.has(n.id)) enqueue(n.id)
  }
  drain()

  const ids = [...nodes.filter((n) => !emitted.has(n.id)).map((n) => n.id), ...order]

  return ids.flatMap((id) => {
    const node = byId.get(id)
    return node ? [node] : []
  })
}
