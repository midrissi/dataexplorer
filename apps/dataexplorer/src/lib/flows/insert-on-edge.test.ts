import { describe, expect, test } from 'bun:test'
import { createFlowNode } from './create-node'
import { createEmptyFlowDocument } from './document'
import { insertFlowNodeOnEdge } from './insert-on-edge'
import type { FlowDocument } from './types'

function docWithEdge(): FlowDocument {
  const base = createEmptyFlowDocument({ id: 'f1', name: 'T' })
  const log = createFlowNode('log', { x: 160, y: 0 })
  log.id = 'log1'
  return {
    ...base,
    nodes: [
      ...base.nodes.filter((n) => n.type === 'manual'),
      log,
      ...base.nodes.filter((n) => n.type === 'end'),
    ],
    edges: [
      {
        id: 'e-mid',
        source: 'start',
        target: 'log1',
        sourceHandle: 'stdout',
        targetHandle: 'in',
      },
      {
        id: 'e-end',
        source: 'log1',
        target: 'end',
        sourceHandle: 'stdout',
        targetHandle: 'in',
      },
    ],
  }
}

describe('insertFlowNodeOnEdge', () => {
  test('splices a block between source and target', () => {
    const result = insertFlowNodeOnEdge(docWithEdge(), 'e-mid', 'set')
    expect(result).not.toBeNull()
    if (!result) return
    expect(result.document.edges.some((e) => e.id === 'e-mid')).toBe(false)
    expect(
      result.document.edges.some(
        (e) => e.source === 'start' && e.target === result.nodeId && e.targetHandle === 'in'
      )
    ).toBe(true)
    expect(
      result.document.edges.some(
        (e) => e.source === result.nodeId && e.target === 'log1' && e.sourceHandle === 'stdout'
      )
    ).toBe(true)
  })

  test('rejects Start/End/note inserts', () => {
    const doc = docWithEdge()
    expect(insertFlowNodeOnEdge(doc, 'e-mid', 'manual')).toBeNull()
    expect(insertFlowNodeOnEdge(doc, 'e-mid', 'end')).toBeNull()
    expect(insertFlowNodeOnEdge(doc, 'e-mid', 'note')).toBeNull()
  })

  test('returns null for missing edge', () => {
    expect(insertFlowNodeOnEdge(docWithEdge(), 'missing', 'log')).toBeNull()
  })
})
