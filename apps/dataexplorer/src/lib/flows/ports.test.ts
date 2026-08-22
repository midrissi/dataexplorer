import { describe, expect, test } from 'bun:test'
import { createEmptyFlowDocument } from './document'
import { renameNodeId, validateBlockId } from './ports'
import type { FlowDocument } from './types'

function docWithLog(): FlowDocument {
  const base = createEmptyFlowDocument({ id: 'f1', name: 'T' })
  return {
    ...base,
    nodes: [
      ...base.nodes,
      {
        id: 'log1',
        type: 'log',
        position: { x: 160, y: 0 },
        data: {
          name: 'Log',
          inputs: [{ name: 'in' }],
          outputs: [{ name: 'stdout' }, { name: 'error' }],
          config: { message: '{{nodes.log1.stdout}}' },
        },
      },
    ],
    edges: [
      {
        id: 'e1',
        source: 'start',
        target: 'log1',
        sourceHandle: 'stdout',
        targetHandle: 'in',
      },
    ],
  }
}

describe('renameNodeId', () => {
  test('rewrites node id, edges, and nodes.<id> templates', () => {
    const next = renameNodeId(docWithLog(), 'log1', 'summary')
    expect(next.nodes.some((n) => n.id === 'log1')).toBe(false)
    expect(next.nodes.some((n) => n.id === 'summary')).toBe(true)
    expect(next.edges).toEqual([
      {
        id: 'e1',
        source: 'start',
        target: 'summary',
        sourceHandle: 'stdout',
        targetHandle: 'in',
      },
    ])
    const log = next.nodes.find((n) => n.id === 'summary')
    expect(log?.data.config.message).toBe('{{nodes.summary.stdout}}')
  })

  test('rejects empty or duplicate ids', () => {
    const doc = docWithLog()
    expect(validateBlockId('', doc, 'log1')).toBe('empty')
    expect(validateBlockId('start', doc, 'log1')).toBe('duplicate')
    expect(validateBlockId('summary', doc, 'log1')).toBeNull()
  })
})
