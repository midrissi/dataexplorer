import './blocks'
import { defaultConfigForType, defaultPortsForType } from './blocks/registry'
import type { FlowNode, FlowNodeType } from './types'

/** Custom MIME (may be stripped by Electron / some browsers). */
export const FLOW_NODE_DND_MIME = 'application/x-quadrokit-flow-node'

/** `text/plain` payload prefix — reliable across desktop webviews. */
export const FLOW_NODE_DND_TEXT_PREFIX = 'quadrokit-flow-node:'

export function encodeFlowNodeDragType(type: string): string {
  return `${FLOW_NODE_DND_TEXT_PREFIX}${type}`
}

/** Read palette drag type from a drop event (custom MIME or text/plain fallback). */
export function decodeFlowNodeDragType(dataTransfer: DataTransfer): string | null {
  const custom = dataTransfer.getData(FLOW_NODE_DND_MIME).trim()
  if (custom) return custom
  const text = dataTransfer.getData('text/plain').trim()
  if (text.startsWith(FLOW_NODE_DND_TEXT_PREFIX)) {
    return text.slice(FLOW_NODE_DND_TEXT_PREFIX.length).trim() || null
  }
  return null
}

export function createFlowNode(type: FlowNodeType, position: { x: number; y: number }): FlowNode {
  const ports = defaultPortsForType(type)
  return {
    id: `${type}_${Date.now()}`,
    type,
    position,
    data: {
      name: type,
      inputs: ports.inputs,
      outputs: ports.outputs,
      config: defaultConfigForType(type),
    },
  }
}
