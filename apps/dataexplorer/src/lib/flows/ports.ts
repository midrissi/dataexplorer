/** Default ports, result shaping, and block-id helpers for flow nodes. */

import { defaultPortsForType as registryDefaultPorts } from './blocks/registry'
import { csvOutputPorts } from './csv-config'
import { purgeOutputPorts } from './purge-config'
import { queryOutputPorts } from './query-config'
import type {
  CsvImportConfig,
  FlowDocument,
  FlowEdge,
  FlowNode,
  FlowNodeResult,
  FlowNodeType,
  FlowPort,
  PurgeConfig,
  QueryConfig,
} from './types'

export const RESERVED_BLOCK_ID_NAMES = new Set(['output', 'input', 'inputs', 'error', 'outputs'])

/** Structural keys on {@link FlowNodeResult} that must not be overwritten by port names. */
const STRUCTURAL_RESULT_KEYS = new Set(['output', 'input', 'inputs'])

/** Standard failure output — wire to log / catch / recovery blocks. */
export const FLOW_ERROR_PORT_NAME = 'error'

export const BLOCK_ID_RE = /^[A-Za-z_][A-Za-z0-9_]*$/

/** Append an `error` output when missing (most executable blocks). */
export function withErrorOutputPort(outputs: FlowPort[]): FlowPort[] {
  if (outputs.some((p) => p.name === FLOW_ERROR_PORT_NAME)) return outputs
  return [...outputs, { name: FLOW_ERROR_PORT_NAME }]
}

export function hasErrorOutputPort(node: FlowNode): boolean {
  const outs = node.data.outputs?.length
    ? node.data.outputs
    : defaultPortsForType(node.type).outputs
  return outs.some((p) => p.name === FLOW_ERROR_PORT_NAME)
}

/** Payload emitted on the `error` port (and usable from templates). */
export function flowErrorPayload(err: unknown): { message: string; name?: string } {
  if (err instanceof Error) {
    return { message: err.message, name: err.name }
  }
  return { message: String(err) }
}

export function defaultPortsForType(type: FlowNodeType): {
  inputs: FlowPort[]
  outputs: FlowPort[]
} {
  return registryDefaultPorts(type)
}

/** Ensure `for` nodes gain new default ports without dropping custom ones. */
function mergeForOutputPorts(existing: FlowPort[]): FlowPort[] {
  const defaults = defaultPortsForType('for').outputs
  const byName = new Map(existing.map((p) => [p.name, p]))
  const ordered: FlowPort[] = []
  for (const d of defaults) {
    ordered.push(byName.get(d.name) ?? d)
    byName.delete(d.name)
  }
  for (const p of existing) {
    if (byName.has(p.name)) {
      ordered.push(p)
      byName.delete(p.name)
    }
  }
  return ordered
}

export function ensureNodePorts(node: FlowNode): FlowNode {
  const defaults = defaultPortsForType(node.type)
  const inputs = node.data.inputs?.length ? node.data.inputs : defaults.inputs
  let outputs = node.data.outputs?.length ? node.data.outputs : defaults.outputs
  if (node.type === 'for') {
    outputs = mergeForOutputPorts(outputs)
  }
  if (node.type === 'csv') {
    outputs = csvOutputPorts(node.data.config as CsvImportConfig)
  }
  if (node.type === 'query') {
    outputs = queryOutputPorts(node.data.config as QueryConfig)
  }
  if (node.type === 'purge') {
    outputs = purgeOutputPorts(node.data.config as PurgeConfig)
  }
  // Migrate older docs / fixed blocks: ensure an error out when the type supports outputs.
  if (node.type !== 'note' && outputs.length > 0) {
    outputs = withErrorOutputPort(outputs)
  }
  let config = node.data.config
  let configChanged = false
  if (node.type === 'log' && typeof config.message === 'string') {
    const nextMessage = config.message.replace(
      /\{\{\s*nodes\.http\.stdout\.status\s*\}\}/g,
      '{{inputs.in.status}}'
    )
    if (nextMessage !== config.message) {
      config = { ...config, message: nextMessage }
      configChanged = true
    }
  }
  const outputsChanged =
    outputs.length !== (node.data.outputs?.length ?? 0) ||
    outputs.some((p, i) => p.name !== node.data.outputs?.[i]?.name)
  if (node.data.inputs === inputs && !outputsChanged && !configChanged) {
    return node
  }
  return {
    ...node,
    data: {
      ...node.data,
      inputs,
      outputs,
      config,
    },
  }
}

export function migrateDocumentPorts(doc: FlowDocument): FlowDocument {
  return {
    ...doc,
    nodes: doc.nodes.map((n) => ensureNodePorts(n)),
  }
}

export function parsePorts(raw: unknown): FlowPort[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined
  const out: FlowPort[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue
    const rec = item as Record<string, unknown>
    const name = typeof rec.name === 'string' ? rec.name.trim() : ''
    if (!name || !BLOCK_ID_RE.test(name)) continue
    out.push({
      name,
      label: typeof rec.label === 'string' ? rec.label : undefined,
    })
  }
  return out.length ? out : undefined
}

export function validateBlockId(
  id: string,
  doc: FlowDocument,
  exceptNodeId?: string
): string | null {
  const trimmed = id.trim()
  if (!trimmed) return 'empty'
  if (!BLOCK_ID_RE.test(trimmed)) return 'invalid'
  if (RESERVED_BLOCK_ID_NAMES.has(trimmed)) return 'reserved'
  const clash = doc.nodes.some((n) => n.id === trimmed && n.id !== exceptNodeId)
  if (clash) return 'duplicate'
  return null
}

export function renameNodeId(doc: FlowDocument, fromId: string, toId: string): FlowDocument {
  if (fromId === toId) return doc
  return {
    ...doc,
    nodes: doc.nodes.map((n) => {
      const next = n.id === fromId ? { ...n, id: toId } : n
      return {
        ...next,
        data: {
          ...next.data,
          config: rewriteNodeIdInConfig(next.data.config, fromId, toId),
        },
      }
    }),
    edges: doc.edges.map((e) => ({
      ...e,
      source: e.source === fromId ? toId : e.source,
      target: e.target === fromId ? toId : e.target,
    })),
    updatedAt: new Date().toISOString(),
  }
}

/** Rewrite `nodes.<fromId>…` template refs inside string config values. */
function rewriteNodeIdInConfig(
  config: Record<string, unknown>,
  fromId: string,
  toId: string
): Record<string, unknown> {
  const re = new RegExp(`nodes\\.${escapeRegExp(fromId)}(?![A-Za-z0-9_])`, 'g')
  const rewrite = (value: unknown): unknown => {
    if (typeof value === 'string') return value.replace(re, `nodes.${toId}`)
    if (Array.isArray(value)) return value.map(rewrite)
    if (value && typeof value === 'object') {
      const out: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        out[k] = rewrite(v)
      }
      return out
    }
    return value
  }
  return rewrite(config) as Record<string, unknown>
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function sourcePortValue(
  sourceResult: unknown,
  sourceHandle: string | null | undefined,
  sourceNode: FlowNode | undefined
): unknown {
  if (sourceResult == null) return undefined
  if (!isNodeResult(sourceResult)) {
    // Legacy flat value
    if (!sourceHandle || sourceHandle === 'default' || sourceHandle === 'stdout') {
      return sourceResult
    }
    return undefined
  }
  const handle = sourceHandle && sourceHandle !== 'default' ? sourceHandle : null
  if (handle) {
    if (
      handle in sourceResult &&
      handle !== 'output' &&
      handle !== 'input' &&
      handle !== 'inputs'
    ) {
      return sourceResult[handle]
    }
    const outs = sourceNode?.data.outputs ?? defaultPortsForType(sourceNode?.type ?? 'log').outputs
    const idx = outs.findIndex((p) => p.name === handle)
    if (idx >= 0) return sourceResult.output[idx]
  }
  // Default / missing handle → first output
  return sourceResult.output[0]
}

export function isNodeResult(value: unknown): value is FlowNodeResult {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Array.isArray((value as FlowNodeResult).output) &&
    Array.isArray((value as FlowNodeResult).input)
  )
}

/** Resolve a named port's runtime value from a stored node result. */
export function portRuntimeValue(
  result: unknown,
  direction: 'input' | 'output',
  port: FlowPort,
  index: number
): unknown {
  if (result == null) return undefined
  if (!isNodeResult(result)) {
    if (direction === 'output' && (index === 0 || port.name === 'stdout')) return result
    return undefined
  }
  if (direction === 'input') {
    if (port.name in result.inputs) return result.inputs[port.name]
    return result.input[index]
  }
  if (
    port.name in result &&
    port.name !== 'output' &&
    port.name !== 'input' &&
    port.name !== 'inputs'
  ) {
    return result[port.name]
  }
  return result.output[index]
}

/** Collect distinct data per input port from inbound edges. */
export function gatherNodeInputs(
  doc: FlowDocument,
  node: FlowNode,
  nodeOutputs: Record<string, unknown>
): { input: unknown[]; inputs: Record<string, unknown> } {
  const ports = node.data.inputs?.length ? node.data.inputs : defaultPortsForType(node.type).inputs
  const input: unknown[] = []
  const inputs: Record<string, unknown> = {}

  for (let i = 0; i < ports.length; i++) {
    const port = ports[i]
    if (!port) continue
    const edges = inboundEdges(doc, node.id, port.name, ports.length === 1)
    let value: unknown
    for (const edge of edges) {
      const sourceNode = doc.nodes.find((n) => n.id === edge.source)
      value = sourcePortValue(nodeOutputs[edge.source], edge.sourceHandle, sourceNode)
    }
    input[i] = value
    inputs[port.name] = value
  }
  return { input, inputs }
}

function inboundEdges(
  doc: FlowDocument,
  nodeId: string,
  portName: string,
  singleInput: boolean
): FlowEdge[] {
  return doc.edges.filter((e) => {
    if (e.target !== nodeId) return false
    if (!e.targetHandle || e.targetHandle === 'default') {
      // Legacy edges without targetHandle attach to the only / first input
      return singleInput || portName === 'in'
    }
    return e.targetHandle === portName
  })
}

export function buildNodeResult(args: {
  node: FlowNode
  input: unknown[]
  inputs: Record<string, unknown>
  /** Values aligned to output ports (sparse ok for branches). */
  outputValues: unknown[]
  error?: string
}): FlowNodeResult {
  const outputs = args.node.data.outputs?.length
    ? args.node.data.outputs
    : defaultPortsForType(args.node.type).outputs
  const output: unknown[] = outputs.map((_, i) => args.outputValues[i])
  const result: FlowNodeResult = {
    output,
    input: args.input,
    inputs: { ...args.inputs },
  }
  if (args.error) result.error = args.error
  for (let i = 0; i < outputs.length; i++) {
    const name = outputs[i]?.name
    if (!name || STRUCTURAL_RESULT_KEYS.has(name)) continue
    result[name] = output[i]
  }
  return result
}

/** Wrap a single-value executor output into a structured result. */
export function wrapSingleOutput(
  node: FlowNode,
  value: unknown,
  ports: { input: unknown[]; inputs: Record<string, unknown> },
  handle?: string | null
): FlowNodeResult {
  const outputs = node.data.outputs?.length
    ? node.data.outputs
    : defaultPortsForType(node.type).outputs
  const outputValues = outputs.map((p) => {
    if (handle && handle !== 'default') {
      return p.name === handle ? value : undefined
    }
    // Single-value nodes: put value on first port only
    return p === outputs[0] ? value : undefined
  })
  // If handle specified for branch, only that slot
  if (handle && handle !== 'default') {
    const idx = outputs.findIndex((p) => p.name === handle)
    if (idx >= 0) {
      const sparse = outputs.map(() => undefined as unknown)
      sparse[idx] = value
      return buildNodeResult({
        node,
        input: ports.input,
        inputs: ports.inputs,
        outputValues: sparse,
      })
    }
  }
  return buildNodeResult({
    node,
    input: ports.input,
    inputs: ports.inputs,
    outputValues,
  })
}

/** Wrap multiple named port values into a structured result. */
export function wrapMultiOutput(
  node: FlowNode,
  valuesByPort: Record<string, unknown>,
  ports: { input: unknown[]; inputs: Record<string, unknown> }
): FlowNodeResult {
  const outputs = node.data.outputs?.length
    ? node.data.outputs
    : defaultPortsForType(node.type).outputs
  const outputValues = outputs.map((p) => valuesByPort[p.name])
  return buildNodeResult({
    node,
    input: ports.input,
    inputs: ports.inputs,
    outputValues,
  })
}

/**
 * Publish for-loop ports.
 * During iteration: `item` / `index` / `items` (source array).
 * After completion: pass mapped results as `items` and `done` (Array.map return).
 */
export function buildForLoopResult(
  node: FlowNode,
  ports: { input: unknown[]; inputs: Record<string, unknown> },
  state: {
    item?: unknown
    index: number
    items: unknown[]
    done?: unknown
  }
): FlowNodeResult {
  const outputs = node.data.outputs?.length
    ? node.data.outputs
    : defaultPortsForType(node.type).outputs
  const outputValues = outputs.map((p) => {
    switch (p.name) {
      case 'item':
        return state.item
      case 'index':
        return state.index
      case 'items':
        return state.items
      case 'done':
        return state.done
      default:
        return undefined
    }
  })
  return buildNodeResult({
    node,
    input: ports.input,
    inputs: ports.inputs,
    outputValues,
  })
}

/** @deprecated Use buildForLoopResult — kept for call sites that only need the source list. */
export function wrapForItems(
  node: FlowNode,
  items: unknown[],
  ports: { input: unknown[]; inputs: Record<string, unknown> }
): FlowNodeResult {
  return buildForLoopResult(node, ports, { index: 0, items })
}

/** Primary stdout / first output value from a node result. */
export function primaryNodeValue(result: unknown): unknown {
  if (result == null) return undefined
  if (isNodeResult(result)) {
    if (result.stdout !== undefined) return result.stdout
    return result.output[0]
  }
  return result
}
