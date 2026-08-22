import { describe, expect, test } from 'bun:test'
import { createFlowNode } from './create-node'
import { createEmptyFlowDocument } from './document'
import { duplicateFlowNode } from './duplicate-node'
import { FLOW_INSERT_GAP, flowNodeWidth } from './make-room'
import type { FlowDocument } from './types'

function docWithLog(): FlowDocument {
  const base = createEmptyFlowDocument({ id: 'f1', name: 'T' })
  const log = createFlowNode('log', { x: 160, y: 40 })
  log.id = 'log1'
  log.data.name = 'Print'
  log.data.config = { message: 'hello', level: 'info' }
  log.data.breakpoint = true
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

describe('duplicateFlowNode', () => {
  test('clones the block after the original and splices a single outgoing wire', () => {
    const result = duplicateFlowNode(docWithLog(), 'log1')
    expect(result).not.toBeNull()
    if (!result) return

    const copy = result.document.nodes.find((n) => n.id === result.nodeId)
    const original = result.document.nodes.find((n) => n.id === 'log1')
    const end = result.document.nodes.find((n) => n.id === 'end')
    expect(copy?.type).toBe('log')
    expect(copy?.data.name).toBe('Print')
    expect(copy?.data.config).toEqual({ message: 'hello', level: 'info' })
    expect(copy?.data.breakpoint).toBeUndefined()
    expect(original?.data.breakpoint).toBe(true)
    expect(copy?.data.config).not.toBe(original?.data.config)

    const ids = result.document.nodes.map((n) => n.id)
    expect(ids.indexOf(result.nodeId)).toBe(ids.indexOf('log1') + 1)

    expect(copy && original && end).toBeTruthy()
    if (!copy || !original || !end) return
    expect(copy.position.x).toBeGreaterThan(original.position.x)
    expect(copy.position.x).toBeLessThan(end.position.x)
    expect(end.position.x).toBeGreaterThan(320)
    expect(copy.position.x + flowNodeWidth(copy) + FLOW_INSERT_GAP).toBeLessThanOrEqual(
      end.position.x
    )

    expect(
      result.document.edges.some(
        (e) => e.source === 'log1' && e.target === result.nodeId && e.sourceHandle === 'stdout'
      )
    ).toBe(true)
    expect(
      result.document.edges.some(
        (e) => e.source === result.nodeId && e.target === 'end' && e.sourceHandle === 'stdout'
      )
    ).toBe(true)
    expect(result.document.edges.some((e) => e.source === 'log1' && e.target === 'end')).toBe(false)
  })

  test('rejects Start and End', () => {
    const doc = docWithLog()
    expect(duplicateFlowNode(doc, 'start')).toBeNull()
    expect(duplicateFlowNode(doc, 'end')).toBeNull()
  })

  test('returns null for a missing node', () => {
    expect(duplicateFlowNode(docWithLog(), 'missing')).toBeNull()
  })

  test('assigns a unique id when duplicating twice', () => {
    const first = duplicateFlowNode(docWithLog(), 'log1')
    expect(first).not.toBeNull()
    if (!first) return
    const second = duplicateFlowNode(first.document, 'log1')
    expect(second).not.toBeNull()
    if (!second) return
    expect(second.nodeId).not.toBe(first.nodeId)
    expect(second.document.nodes.filter((n) => n.type === 'log')).toHaveLength(3)
  })

  test('places a disconnected copy to the right when the node fans out', () => {
    const base = createEmptyFlowDocument({ id: 'f2', name: 'If' })
    const gate = createFlowNode('if', { x: 200, y: 0 })
    gate.id = 'gate'
    const yes = createFlowNode('log', { x: 480, y: -80 })
    yes.id = 'yes'
    const no = createFlowNode('log', { x: 480, y: 80 })
    no.id = 'no'
    const doc: FlowDocument = {
      ...base,
      nodes: [
        ...base.nodes.filter((n) => n.type === 'manual'),
        gate,
        yes,
        no,
        ...base.nodes.filter((n) => n.type === 'end'),
      ],
      edges: [
        { id: 'e-true', source: 'gate', target: 'yes', sourceHandle: 'true', targetHandle: 'in' },
        { id: 'e-false', source: 'gate', target: 'no', sourceHandle: 'false', targetHandle: 'in' },
      ],
    }

    const result = duplicateFlowNode(doc, 'gate')
    expect(result).not.toBeNull()
    if (!result) return
    const copy = result.document.nodes.find((n) => n.id === result.nodeId)
    expect(copy?.position.x).toBeGreaterThan(gate.position.x)
    expect(result.document.edges.some((e) => e.source === 'gate' && e.target === 'yes')).toBe(true)
    expect(result.document.edges.some((e) => e.source === result.nodeId)).toBe(false)
  })
})
