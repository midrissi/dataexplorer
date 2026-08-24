import './blocks'
import { hasTrustedFolderFs } from '~/lib/trusted-folders'
import { migrateRandomConfigToInject } from './blocks/inject-argument'
import {
  isClientOnlyFlowNodeType,
  isExecutableFlowNodeType,
  isValidFlowBlockTypeId,
} from './blocks/registry'
import { ensureFlowBoundaries } from './boundaries'
import { defaultPortsForType, ensureNodePorts, parsePorts } from './ports'
import {
  FLOW_SCHEMA_VERSION,
  type FlowDocument,
  type FlowEdge,
  type FlowNode,
  type FlowNodeType,
  type FlowVariable,
} from './types'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function asNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function asPositiveNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined
}

function parseNodeType(value: unknown): FlowNodeType | null {
  if (typeof value !== 'string' || !value) return null
  // Accept registered blocks and any valid external/marketplace id pattern.
  if (isValidFlowBlockTypeId(value)) return value
  return null
}

function parseNode(raw: unknown, index: number): FlowNode | null {
  if (!isRecord(raw)) return null
  const dataRaw = isRecord(raw.data) ? raw.data : {}
  let config = isRecord(dataRaw.config) ? { ...dataRaw.config } : {}
  let typeValue: unknown = raw.type
  if (typeValue === 'random') {
    typeValue = 'inject'
    config = migrateRandomConfigToInject(config)
  }
  const type = parseNodeType(typeValue)
  if (!type) return null
  const id = asString(raw.id, `node-${index}`)
  const position = isRecord(raw.position)
    ? { x: asNumber(raw.position.x), y: asNumber(raw.position.y) }
    : { x: 0, y: index * 80 }
  if (type === 'log' && typeof config.message === 'string') {
    // Prefer wire-relative templates so renamed block ids don't break log messages.
    config.message = config.message.replace(
      /\{\{\s*nodes\.http\.stdout\.status\s*\}\}/g,
      '{{inputs.in.status}}'
    )
  }
  const defaults = defaultPortsForType(type)
  const inputs = parsePorts(dataRaw.inputs) ?? defaults.inputs
  const outputs = parsePorts(dataRaw.outputs) ?? defaults.outputs
  const width = asPositiveNumber(raw.width)
  const height = asPositiveNumber(raw.height)
  return {
    id,
    type,
    position,
    ...(width ? { width } : {}),
    ...(height ? { height } : {}),
    data: {
      name: asString(dataRaw.name, type),
      color: typeof dataRaw.color === 'string' ? dataRaw.color : undefined,
      notes: typeof dataRaw.notes === 'string' ? dataRaw.notes : undefined,
      disabled: isExecutableFlowNodeType(type) && Boolean(dataRaw.disabled),
      breakpoint: isExecutableFlowNodeType(type) && Boolean(dataRaw.breakpoint),
      inputs,
      outputs,
      config,
    },
  }
}

function parseEdge(raw: unknown, index: number): FlowEdge | null {
  if (!isRecord(raw)) return null
  const source = asString(raw.source)
  const target = asString(raw.target)
  if (!source || !target) return null
  return {
    id: asString(raw.id, `edge-${index}`),
    source,
    target,
    sourceHandle: raw.sourceHandle == null ? null : asString(raw.sourceHandle, 'default') || null,
    targetHandle: raw.targetHandle == null ? null : asString(raw.targetHandle) || null,
  }
}

function parseVariables(raw: unknown): FlowVariable[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const out: FlowVariable[] = []
  for (const item of raw) {
    if (!isRecord(item)) continue
    const key = asString(item.key).trim()
    if (!key) continue
    out.push({
      key,
      value: asString(item.value),
      secret: Boolean(item.secret),
    })
  }
  return out
}

export type ParseFlowDocumentResult =
  | { ok: true; document: FlowDocument }
  | { ok: false; error: string }

/** Accept schema v1 (migrate ports) and v2. */
export function parseFlowDocument(input: unknown): ParseFlowDocumentResult {
  if (!isRecord(input)) {
    return { ok: false, error: 'Flow document must be an object' }
  }
  const schemaVersion = asNumber(input.schemaVersion, FLOW_SCHEMA_VERSION)
  if (schemaVersion !== 1 && schemaVersion !== FLOW_SCHEMA_VERSION) {
    return { ok: false, error: `Unsupported flow schema version: ${schemaVersion}` }
  }
  const id = asString(input.id).trim()
  const name = asString(input.name).trim()
  if (!id) return { ok: false, error: 'Flow document requires id' }
  if (!name) return { ok: false, error: 'Flow document requires name' }

  const nodesRaw = Array.isArray(input.nodes) ? input.nodes : []
  const edgesRaw = Array.isArray(input.edges) ? input.edges : []
  const nodes: FlowNode[] = []
  for (let i = 0; i < nodesRaw.length; i++) {
    const node = parseNode(nodesRaw[i], i)
    if (node) nodes.push(ensureNodePorts(node))
  }
  const edges: FlowEdge[] = []
  for (let i = 0; i < edgesRaw.length; i++) {
    const edge = parseEdge(edgesRaw[i], i)
    if (edge) edges.push(edge)
  }

  const viewport = isRecord(input.viewport)
    ? {
        x: asNumber(input.viewport.x),
        y: asNumber(input.viewport.y),
        zoom: asNumber(input.viewport.zoom, 1),
      }
    : undefined

  return {
    ok: true,
    document: ensureFlowBoundaries({
      schemaVersion: FLOW_SCHEMA_VERSION,
      id,
      name,
      description: typeof input.description === 'string' ? input.description : undefined,
      tags: Array.isArray(input.tags)
        ? input.tags.filter((t): t is string => typeof t === 'string')
        : undefined,
      nodes,
      edges,
      viewport,
      variables: parseVariables(input.variables),
      updatedAt: asString(input.updatedAt, new Date().toISOString()),
    }),
  }
}

export function serializeFlowDocument(doc: FlowDocument): string {
  return `${JSON.stringify(doc, null, 2)}\n`
}

export function createEmptyFlowDocument(partial?: { id?: string; name?: string }): FlowDocument {
  const id =
    partial?.id ??
    (typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `flow-${Date.now()}`)
  const startPorts = defaultPortsForType('manual')
  const endPorts = defaultPortsForType('end')
  return ensureFlowBoundaries({
    schemaVersion: FLOW_SCHEMA_VERSION,
    id,
    name: partial?.name ?? 'Untitled flow',
    nodes: [
      {
        id: 'start',
        type: 'manual',
        position: { x: 0, y: 0 },
        data: {
          name: 'Start',
          inputs: startPorts.inputs,
          outputs: startPorts.outputs,
          config: { inputs: [] },
        },
      },
      {
        id: 'end',
        type: 'end',
        position: { x: 320, y: 0 },
        data: {
          name: 'End',
          inputs: endPorts.inputs,
          outputs: endPorts.outputs,
          config: {},
        },
      },
    ],
    edges: [
      {
        id: 'e-start-end',
        source: 'start',
        target: 'end',
        sourceHandle: 'stdout',
        targetHandle: 'in',
      },
    ],
    variables: [],
    updatedAt: new Date().toISOString(),
  })
}

export function countExecutableNodes(doc: FlowDocument): number {
  return doc.nodes.filter((n) => isExecutableFlowNodeType(n.type) && !n.data.disabled).length
}

export function flowRequiresClientRunner(doc: FlowDocument): boolean {
  return doc.nodes.some(
    (n) =>
      !n.data.disabled &&
      (isClientOnlyFlowNodeType(n.type) ||
        (typeof n.data.config.template === 'string' && n.data.config.template.includes('$files')))
  )
}

/** True when the flow reads trusted folders (`file` nodes or `$files` templates). */
export function flowRequiresTrustedFolders(doc: FlowDocument): boolean {
  return doc.nodes.some((n) => {
    if (n.data.disabled) return false
    if (n.type === 'file' || n.type === 'csv') return true
    return configReferencesTrustedFiles(n.data.config)
  })
}

function configReferencesTrustedFiles(config: Record<string, unknown>): boolean {
  try {
    return JSON.stringify(config).includes('$files')
  } catch {
    return false
  }
}

/**
 * Why local Run is unavailable in this environment, or `null` when Run is allowed.
 * i18n key under `flows.*` (e.g. `flows.runRequiresDesktopTrustedFolders`).
 */
export function getFlowLocalRunBlockReason(doc: FlowDocument | null): string | null {
  if (!doc) return 'flows.noFlowSelected'
  if (flowRequiresTrustedFolders(doc) && !hasTrustedFolderFs()) {
    return 'flows.runRequiresDesktopTrustedFolders'
  }
  return null
}

export function cloneFlowDocument(doc: FlowDocument, name?: string): FlowDocument {
  const id =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `flow-${Date.now()}`
  return {
    ...structuredClone(doc),
    id,
    name: name ?? `${doc.name} (copy)`,
    schemaVersion: FLOW_SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
  }
}
