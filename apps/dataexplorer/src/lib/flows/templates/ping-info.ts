import { defaultPortsForType } from '../ports'
import { FLOW_SCHEMA_VERSION, type FlowDocument } from '../types'

export function createPingInfoFlow(): FlowDocument {
  const startPorts = defaultPortsForType('manual')
  const httpPorts = defaultPortsForType('http')
  const logPorts = defaultPortsForType('log')
  const col = (i: number) => i * 280
  return {
    schemaVersion: FLOW_SCHEMA_VERSION,
    id: 'template-ping-info',
    name: 'Ping $info',
    description: 'HTTP GET /rest/$info against the current server.',
    tags: ['template', 'http'],
    updatedAt: new Date().toISOString(),
    nodes: [
      {
        id: 'start',
        type: 'manual',
        position: { x: col(0), y: 0 },
        data: {
          name: 'Start',
          inputs: startPorts.inputs,
          outputs: startPorts.outputs,
          config: {},
        },
      },
      {
        id: 'http',
        type: 'http',
        position: { x: col(1), y: 0 },
        data: {
          name: 'GET $info',
          inputs: httpPorts.inputs,
          outputs: httpPorts.outputs,
          config: { method: 'GET', path: '/rest/$info', targetMode: 'current' },
        },
      },
      {
        id: 'log',
        type: 'log',
        position: { x: col(2), y: 0 },
        data: {
          name: 'Log status',
          inputs: logPorts.inputs,
          outputs: logPorts.outputs,
          config: {
            message: 'Info status: {{inputs.in.status}}',
            level: 'info',
          },
        },
      },
    ],
    edges: [
      {
        id: 'e0',
        source: 'start',
        target: 'http',
        sourceHandle: 'stdout',
        targetHandle: 'in',
      },
      {
        id: 'e1',
        source: 'http',
        target: 'log',
        sourceHandle: 'stdout',
        targetHandle: 'in',
      },
    ],
  }
}
