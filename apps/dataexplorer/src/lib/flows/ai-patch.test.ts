import { describe, expect, it } from 'bun:test'
import {
  applyFlowPatch,
  lastLinkedNodeId,
  parseReplaceDocument,
  summarizeFlowDocument,
} from './ai-patch'
import { createEmptyFlowDocument } from './document'
import { edge, node } from './templates/helpers'

function sampleFlow() {
  return {
    ...createEmptyFlowDocument({ id: 'f1', name: 'Demo' }),
    nodes: [
      node('start', 'manual', { x: 0, y: 0 }, { name: 'Start' }),
      node(
        'list',
        'query',
        { x: 200, y: 0 },
        {
          name: 'List',
          config: { queries: [{ dataClass: 'Employee', top: 10 }] },
        }
      ),
      node('log1', 'log', { x: 400, y: 0 }, { name: 'Log', config: { message: 'done' } }),
    ],
    edges: [edge('e1', 'start', 'list'), edge('e2', 'list', 'log1')],
  }
}

describe('summarizeFlowDocument', () => {
  it('returns outline without configs', () => {
    const outline = summarizeFlowDocument(sampleFlow())
    expect(outline).toEqual({
      id: 'f1',
      name: 'Demo',
      nodes: [
        { id: 'start', type: 'manual', name: 'Start' },
        { id: 'list', type: 'query', name: 'List' },
        { id: 'log1', type: 'log', name: 'Log' },
      ],
      edges: [
        { source: 'start', target: 'list', sourceHandle: 'stdout', targetHandle: 'in' },
        { source: 'list', target: 'log1', sourceHandle: 'stdout', targetHandle: 'in' },
      ],
    })
    expect(JSON.stringify(outline)).not.toContain('Employee')
  })
})

describe('lastLinkedNodeId', () => {
  it('returns the last executable node on the wired chain', () => {
    expect(lastLinkedNodeId(sampleFlow())).toBe('log1')
  })
})

describe('applyFlowPatch', () => {
  it('inserts before the last linked node with $last', () => {
    const result = applyFlowPatch(sampleFlow(), {
      insert: [{ type: 'timing', beforeNodeId: '$last', name: 'Timing' }],
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const timing = result.document.nodes.find((n) => n.type === 'timing')
    expect(timing).toBeTruthy()
    expect(result.document.edges.some((e) => e.source === 'list' && e.target === timing?.id)).toBe(
      true
    )
    expect(result.document.edges.some((e) => e.source === timing?.id && e.target === 'log1')).toBe(
      true
    )
    expect(result.summary).toContain('inserted timing')
  })

  it('creates and connects a node after Start', () => {
    const blank = createEmptyFlowDocument({ id: 'f2', name: 'Blank' })
    const result = applyFlowPatch(blank, {
      insert: [{ type: 'log', afterNodeId: 'start', id: 'logA', name: 'Hello' }],
      connect: undefined,
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.document.nodes.some((n) => n.id === 'logA')).toBe(true)
    expect(
      result.document.edges.some(
        (e) => e.source === 'start' && e.target === 'logA' && e.sourceHandle === 'stdout'
      )
    ).toBe(true)
  })

  it('rejects unknown block types', () => {
    const result = applyFlowPatch(sampleFlow(), {
      insert: [{ type: 'notARealBlock' }],
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error).toContain('Unknown block type')
  })
})

describe('parseReplaceDocument', () => {
  it('rejects invalid JSON shape', () => {
    const result = parseReplaceDocument({ name: 'no-id' })
    expect(result.ok).toBe(false)
  })

  it('accepts a valid document', () => {
    const result = parseReplaceDocument(sampleFlow())
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.document.id).toBe('f1')
  })
})
