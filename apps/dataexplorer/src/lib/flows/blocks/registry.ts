import type { FlowPort } from '../types'
import { CLIENT_ONLY_NODE_TYPES, EXECUTABLE_NODE_TYPES } from '../types'
import type { FlowBlockDefinition, RegisterFlowBlockOptions } from './types'

const blocks = new Map<string, FlowBlockDefinition>()

const BLOCK_TYPE_RE = /^[A-Za-z_][A-Za-z0-9_./@-]*$/

export function isValidFlowBlockTypeId(type: string): boolean {
  return type.length > 0 && type.length <= 128 && BLOCK_TYPE_RE.test(type)
}

function syncLegacySets(def: FlowBlockDefinition): void {
  if (def.executable === false) {
    EXECUTABLE_NODE_TYPES.delete(def.type)
  } else {
    EXECUTABLE_NODE_TYPES.add(def.type)
  }
  if (def.clientOnly) {
    CLIENT_ONLY_NODE_TYPES.add(def.type)
  } else {
    CLIENT_ONLY_NODE_TYPES.delete(def.type)
  }
}

export function registerFlowBlock(
  def: FlowBlockDefinition,
  options: RegisterFlowBlockOptions = {}
): void {
  if (!isValidFlowBlockTypeId(def.type)) {
    throw new Error(`Invalid flow block type id: "${def.type}"`)
  }
  if (blocks.has(def.type) && !options.allowOverride) {
    throw new Error(`Flow block "${def.type}" is already registered`)
  }
  blocks.set(def.type, def)
  syncLegacySets(def)
}

export function unregisterFlowBlock(type: string): boolean {
  const ok = blocks.delete(type)
  if (ok) {
    EXECUTABLE_NODE_TYPES.delete(type)
    CLIENT_ONLY_NODE_TYPES.delete(type)
  }
  return ok
}

export function getFlowBlock(type: string): FlowBlockDefinition | undefined {
  return blocks.get(type)
}

export function listFlowBlocks(): FlowBlockDefinition[] {
  return [...blocks.values()]
}

export function listPaletteBlocks(): FlowBlockDefinition[] {
  return listFlowBlocks().filter((b) => b.palette !== false && b.category !== 'start')
}

export function getFlowNodeTypes(): string[] {
  return [...blocks.keys()]
}

export function isFlowBlockRegistered(type: string): boolean {
  return blocks.has(type)
}

export function isExecutableFlowNodeType(type: string): boolean {
  const def = blocks.get(type)
  if (!def) return type !== 'note'
  return def.executable !== false
}

export function isClientOnlyFlowNodeType(type: string): boolean {
  return blocks.get(type)?.clientOnly === true
}

export function defaultPortsForType(type: string): {
  inputs: FlowPort[]
  outputs: FlowPort[]
} {
  const def = blocks.get(type)
  if (def) return def.defaultPorts()
  return {
    inputs: [{ name: 'in' }],
    outputs: [{ name: 'stdout' }, { name: 'error' }],
  }
}

export function defaultConfigForType(type: string): Record<string, unknown> {
  const def = blocks.get(type)
  if (def) return def.defaultConfig()
  return {}
}

/** Standard single-input / stdout + error outputs used by most blocks. */
export function standardInOutPorts(): { inputs: FlowPort[]; outputs: FlowPort[] } {
  return {
    inputs: [{ name: 'in' }],
    outputs: [{ name: 'stdout' }, { name: 'error' }],
  }
}

/** Source blocks (inject, interval, …) — no inbound handle; fire when the run starts. */
export function sourceOutPorts(): { inputs: FlowPort[]; outputs: FlowPort[] } {
  return {
    inputs: [],
    outputs: [{ name: 'stdout' }, { name: 'error' }],
  }
}

/** Clear registry (tests only). */
export function __resetFlowBlockRegistryForTests(): void {
  blocks.clear()
}
