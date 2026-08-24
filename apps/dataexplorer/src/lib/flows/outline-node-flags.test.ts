import { describe, expect, it } from 'bun:test'
import { enableFlowNodes, patchFlowNodeFlags } from './outline-node-flags'
import { FLOW_SCHEMA_VERSION, type FlowDocument, type FlowNode, type FlowNodeType } from './types'

function node(
  id: string,
  type: FlowNodeType,
  flags?: { disabled?: boolean; breakpoint?: boolean }
): FlowNode {
  return {
    id,
    type,
    position: { x: 0, y: 0 },
    data: {
      name: id,
      inputs: [{ name: 'in' }],
      outputs: [{ name: 'stdout' }],
      config: {},
      disabled: flags?.disabled,
      breakpoint: flags?.breakpoint,
    },
  }
}

function doc(nodes: FlowNode[]): FlowDocument {
  return {
    schemaVersion: FLOW_SCHEMA_VERSION,
    id: 'flow',
    name: 'Flow',
    description: '',
    tags: [],
    nodes,
    edges: [],
    updatedAt: '2020-01-01T00:00:00.000Z',
  }
}

describe('patchFlowNodeFlags', () => {
  it('toggles disabled and breakpoint independently', () => {
    const start = doc([node('a', 'generate')])
    const disabled = patchFlowNodeFlags(start, 'a', { disabled: true })
    expect(disabled.nodes[0]?.data.disabled).toBe(true)
    expect(disabled.updatedAt).not.toBe(start.updatedAt)

    const both = patchFlowNodeFlags(disabled, 'a', { breakpoint: true })
    expect(both.nodes[0]?.data.disabled).toBe(true)
    expect(both.nodes[0]?.data.breakpoint).toBe(true)
  })

  it('returns the same document when flags are unchanged', () => {
    const start = doc([node('a', 'log', { disabled: true })])
    expect(patchFlowNodeFlags(start, 'a', { disabled: true })).toBe(start)
  })

  it('ignores disable and breakpoint on notes', () => {
    const start = doc([node('n', 'note')])
    expect(patchFlowNodeFlags(start, 'n', { disabled: true, breakpoint: true })).toBe(start)
  })
})

describe('enableFlowNodes', () => {
  it('re-enables only the listed disabled nodes', () => {
    const start = doc([
      node('a', 'generate', { disabled: true }),
      node('b', 'generate', { disabled: true }),
      node('c', 'log'),
    ])
    const next = enableFlowNodes(start, ['a', 'c'])
    expect(next.nodes[0]?.data.disabled).toBe(false)
    expect(next.nodes[1]?.data.disabled).toBe(true)
    expect(next.nodes[2]?.data.disabled).toBeUndefined()
  })

  it('no-ops when nothing listed is disabled', () => {
    const start = doc([node('a', 'log')])
    expect(enableFlowNodes(start, ['a'])).toBe(start)
  })
})
