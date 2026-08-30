/**
 * Extension dependency graph helpers (activation order + enable/disable cascade).
 *
 * Soft-skip: a dependency that does not support the current host environment is
 * ignored for activation gates. Prefer computing effective environments
 * (own ∩ deps) so dependents of desktop-only packages are not host-supported
 * on browser in the first place.
 */

export type ExtensionDepNode = {
  id: string
  /** Declared dependency ids. */
  extensionDependencies?: string[]
  /** Whether this extension supports the current host. */
  hostSupported: boolean
  /** Whether the user has enabled this extension (ignored if not host-supported). */
  enabled: boolean
}

export type TopoSortResult<T extends ExtensionDepNode> = {
  /** Stable topological order among activatable nodes. */
  order: T[]
  /** Ids skipped due to a cycle involving them. */
  cycleIds: string[]
  /** Ids skipped because a host-supported dependency is missing/disabled. */
  blockedIds: string[]
}

/**
 * Whether a dependency is satisfied for activation of a dependent.
 * - Missing from the graph → hard miss (block).
 * - Present but not host-supported → soft skip (ok).
 * - Present, host-supported, and enabled → ok.
 * - Present, host-supported, but disabled → block.
 */
export function isDependencySatisfied(
  dep: ExtensionDepNode | undefined,
  _dependentId: string
): 'ok' | 'soft-skip' | 'missing' | 'disabled' {
  if (!dep) return 'missing'
  if (!dep.hostSupported) return 'soft-skip'
  if (!dep.enabled) return 'disabled'
  return 'ok'
}

/** Ids that declare `dependencyId` in their `extensionDependencies`. */
export function findDependents(nodes: readonly ExtensionDepNode[], dependencyId: string): string[] {
  return nodes
    .filter((node) => (node.extensionDependencies ?? []).includes(dependencyId))
    .map((node) => node.id)
}

/**
 * When enabling `id`, return host-supported dependency ids that are currently disabled
 * (transitively). Soft-skipped (unsupported host) deps are omitted.
 */
export function collectDepsToEnable(nodes: readonly ExtensionDepNode[], id: string): string[] {
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const result: string[] = []
  const seen = new Set<string>()

  const visit = (currentId: string) => {
    const node = byId.get(currentId)
    if (!node) return
    for (const depId of node.extensionDependencies ?? []) {
      if (seen.has(depId)) continue
      seen.add(depId)
      const dep = byId.get(depId)
      if (!dep?.hostSupported) continue
      if (!dep.enabled) {
        result.push(depId)
        visit(depId)
      }
    }
  }

  visit(id)
  return result
}

/**
 * When disabling `id`, return enabled dependents that would be blocked
 * (direct + transitive via the dependency graph), excluding soft-skipped edges.
 */
export function collectDependentsToDisable(
  nodes: readonly ExtensionDepNode[],
  id: string
): string[] {
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const result: string[] = []
  const seen = new Set<string>([id])
  const queue = [id]

  while (queue.length > 0) {
    const current = queue.shift()
    if (current === undefined) break
    for (const node of nodes) {
      if (seen.has(node.id)) continue
      if (!(node.extensionDependencies ?? []).includes(current)) continue
      const dep = byId.get(current)
      // Soft edge: if the dep being disabled is not host-supported, dependents stay.
      if (dep && !dep.hostSupported) continue
      if (!node.enabled || !node.hostSupported) continue
      seen.add(node.id)
      result.push(node.id)
      queue.push(node.id)
    }
  }

  return result
}

/**
 * Stable topological sort of nodes that can activate.
 * Preserves original relative order when there is no dependency edge.
 */
export function topoSortExtensions<T extends ExtensionDepNode>(
  nodes: readonly T[]
): TopoSortResult<T> {
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const index = new Map(nodes.map((n, i) => [n.id, i]))
  const cycleIds = new Set<string>()
  const blockedIds = new Set<string>()

  const canActivate = (node: T): boolean => {
    if (!node.hostSupported || !node.enabled) return false
    for (const depId of node.extensionDependencies ?? []) {
      const status = isDependencySatisfied(byId.get(depId), node.id)
      if (status === 'missing' || status === 'disabled') {
        blockedIds.add(node.id)
        return false
      }
    }
    return true
  }

  const candidates = nodes.filter(canActivate)
  const candidateIds = new Set(candidates.map((n) => n.id))

  // Build adjacency among activatable nodes only (soft-skipped deps are not edges).
  const incoming = new Map<string, Set<string>>()
  const outgoing = new Map<string, Set<string>>()
  for (const node of candidates) {
    incoming.set(node.id, new Set())
    outgoing.set(node.id, new Set())
  }
  for (const node of candidates) {
    for (const depId of node.extensionDependencies ?? []) {
      const dep = byId.get(depId)
      if (!dep?.hostSupported) continue
      if (!candidateIds.has(depId)) continue
      incoming.get(node.id)?.add(depId)
      outgoing.get(depId)?.add(node.id)
    }
  }

  // Kahn with stable tie-break by original index.
  const ready = candidates
    .filter((n) => (incoming.get(n.id)?.size ?? 0) === 0)
    .sort((a, b) => (index.get(a.id) ?? 0) - (index.get(b.id) ?? 0))
  const order: T[] = []
  const placed = new Set<string>()

  while (ready.length > 0) {
    const next = ready.shift()
    if (next === undefined) break
    if (placed.has(next.id)) continue
    placed.add(next.id)
    order.push(next)
    for (const childId of outgoing.get(next.id) ?? []) {
      const set = incoming.get(childId)
      if (!set) continue
      set.delete(next.id)
      if (set.size === 0) {
        const child = byId.get(childId) as T | undefined
        if (child && !placed.has(childId)) {
          ready.push(child)
          ready.sort((a, b) => (index.get(a.id) ?? 0) - (index.get(b.id) ?? 0))
        }
      }
    }
  }

  for (const node of candidates) {
    if (!placed.has(node.id)) cycleIds.add(node.id)
  }

  return {
    order,
    cycleIds: [...cycleIds],
    blockedIds: [...blockedIds].filter((id) => !cycleIds.has(id)),
  }
}
