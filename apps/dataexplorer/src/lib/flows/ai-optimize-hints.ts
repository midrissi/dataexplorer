import type { FlowDocument, FlowNode } from './types'

export type FlowOptimizeHint = {
  id: string
  severity: 'slow' | 'shape'
  nodeIds: string[]
  message: string
  fix: string
}

const LOOP_TYPES = new Set(['for', 'opConcatMap', 'opMergeMap', 'opSwitchMap', 'opExhaustMap'])

const BULK_MUTATION_TYPES = new Set(['create', 'generate', 'update', 'purge', 'csv'])

/** CPU / stream adapters between a loop and the REST mutation (Demo data: for → evaluate → buffer → create). */
const LOOP_PASSTHROUGH_TYPES = new Set([
  'evaluate',
  'log',
  'set',
  'delay',
  'opBufferCount',
  'opWithLatestFrom',
  'opMap',
  'opFilter',
  'opTake',
  'opTap',
  'opForkJoin',
])

function nodeName(node: FlowNode): string {
  return node.data.name?.trim() || node.id
}

function outgoingTargets(doc: FlowDocument, sourceId: string, handles?: Set<string>): FlowNode[] {
  const byId = new Map(doc.nodes.map((n) => [n.id, n]))
  const out: FlowNode[] = []
  for (const edge of doc.edges) {
    if (edge.source !== sourceId) continue
    const handle = edge.sourceHandle ?? 'stdout'
    if (handles && !handles.has(handle) && handle !== 'default') continue
    const target = byId.get(edge.target)
    if (target) out.push(target)
  }
  return out
}

function fieldValues(node: FlowNode): string[] {
  const fields = node.data.config.fields
  if (!fields || typeof fields !== 'object' || Array.isArray(fields)) return []
  return Object.values(fields as Record<string, unknown>).map((v) => String(v ?? ''))
}

function createCount(node: FlowNode): number | null {
  const raw = node.data.config.count
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw
  if (typeof raw === 'string' && /^\d+$/.test(raw.trim())) return Number(raw.trim())
  return null
}

function collectLoopMutations(
  doc: FlowDocument,
  loopId: string,
  handles: Set<string>
): FlowNode[] {
  const found: FlowNode[] = []
  const seen = new Set<string>()
  const queue = outgoingTargets(doc, loopId, handles)
  while (queue.length > 0) {
    const target = queue.shift()
    if (!target || seen.has(target.id)) continue
    seen.add(target.id)
    if (BULK_MUTATION_TYPES.has(target.type)) {
      found.push(target)
      continue
    }
    if (!LOOP_PASSTHROUGH_TYPES.has(target.type)) continue
    queue.push(...outgoingTargets(doc, target.id))
  }
  return found
}

/** Static hints so Flows AI can rewrite slow per-row graphs into bulk generate/zip. */
export function collectFlowOptimizeHints(doc: FlowDocument): FlowOptimizeHint[] {
  const hints: FlowOptimizeHint[] = []

  for (const node of doc.nodes) {
    if (!LOOP_TYPES.has(node.type)) continue
    const handles =
      node.type === 'for' ? new Set(['item', 'stdout', 'default']) : new Set(['stdout', 'default'])
    const mutations = collectLoopMutations(doc, node.id, handles)
    if (mutations.length === 0) continue
    const mutIds = mutations.map((m) => m.id)
    hints.push({
      id: `loop-mutation:${node.id}`,
      severity: 'slow',
      nodeIds: [node.id, ...mutIds],
      message: `${nodeName(node)} (${node.type}) drives ${mutations.map((m) => `${nodeName(m)} (${m.type})`).join(', ')} once per item — each iteration is a REST round trip.`,
      fix: 'For bulk seed/data: replace with generate (createMany). N children per parent → generate parents → repeatEach → generate children with zip (field/from). Keep for only for per-item HTTP/method/log.',
    })
  }

  for (const node of doc.nodes) {
    if (node.type !== 'create') continue
    const n = createCount(node)
    if (n == null || n <= 1) continue
    hints.push({
      id: `create-count:${node.id}`,
      severity: 'slow',
      nodeIds: [node.id],
      message: `${nodeName(node)} is create with count ${n}.`,
      fix: 'Use a generate block (same fields) so rows go through batched createMany.',
    })
  }

  const purges = doc.nodes.filter((n) => n.type === 'purge')
  if (purges.length > 1) {
    hints.push({
      id: 'many-purges',
      severity: 'shape',
      nodeIds: purges.map((n) => n.id),
      message: `${purges.length} purge blocks.`,
      fix: 'Use one purge with dataClasses: ["Child", "Parent", …] (dependents first).',
    })
  }

  for (const node of doc.nodes) {
    if (node.type !== 'generate') continue
    const zip = node.data.config.zip
    const hasZip = Array.isArray(zip) && zip.length > 0
    const usesPick = fieldValues(node).some((v) => v.includes('$pick'))
    if (!usesPick || hasZip) continue
    hints.push({
      id: `pick-vs-zip:${node.id}`,
      severity: 'shape',
      nodeIds: [node.id],
      message: `${nodeName(node)} uses $pick for FKs (random, uneven).`,
      fix: 'Keep $pick when random parent FKs are intended (e.g. employees → Agency). Only if the user wants a guaranteed N children per parent, use repeatEach + zip from nodes.<parent>.stdout.entities (attr ID). Do not invent child generate nodes for $pick-only generates.',
    })
  }

  return hints
}
