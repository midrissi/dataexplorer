import './blocks'
import { defaultConfigForType, defaultPortsForType } from './blocks/registry'
import type { FlowNode, FlowNodeType } from './types'

export const FLOW_NODE_DND_MIME = 'application/x-quadrokit-flow-node'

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
