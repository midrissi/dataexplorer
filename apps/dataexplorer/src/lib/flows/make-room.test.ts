import { describe, expect, test } from 'bun:test'
import { createFlowNode } from './create-node'
import { createEmptyFlowDocument } from './document'
import { descendantNodeIds, FLOW_INSERT_GAP, flowNodeWidth, makeRoomOnEdge } from './make-room'
import type { FlowDocument } from './types'

function emptyStartEnd(): FlowDocument {
  return createEmptyFlowDocument({ id: 'f1', name: 'T' })
}

describe('makeRoomOnEdge', () => {
  test('shifts End far enough that a generate block fits between Start and End', () => {
    const doc = emptyStartEnd()
    const insertedW = flowNodeWidth(createFlowNode('generate', { x: 0, y: 0 }))
    const start = doc.nodes.find((n) => n.id === 'start')
    const endBefore = doc.nodes.find((n) => n.id === 'end')
    expect(start && endBefore).toBeTruthy()
    if (!start || !endBefore) return
    const { nodes, position } = makeRoomOnEdge(doc.nodes, doc.edges, 'start', 'end', insertedW)
    const end = nodes.find((n) => n.id === 'end')
    expect(end).toBeTruthy()
    if (!end) return
    const startRight = start.position.x + flowNodeWidth(start)

    expect(end.position.x).toBeGreaterThan(endBefore.position.x)
    expect(position.x).toBeGreaterThanOrEqual(startRight + FLOW_INSERT_GAP)
    expect(position.x + insertedW + FLOW_INSERT_GAP).toBeLessThanOrEqual(end.position.x)
    expect(nodes.find((n) => n.id === 'start')?.position).toEqual(start.position)
  })

  test('keeps a drop X when the gap is already wide enough', () => {
    const doc = emptyStartEnd()
    const end = doc.nodes.find((n) => n.id === 'end')
    expect(end).toBeTruthy()
    if (!end) return
    end.position = { x: 900, y: 0 }
    const insertedW = 220
    const { nodes, position } = makeRoomOnEdge(doc.nodes, doc.edges, 'start', 'end', insertedW, {
      x: 400,
      y: 12,
    })
    expect(nodes.find((n) => n.id === 'end')?.position.x).toBe(900)
    expect(position).toEqual({ x: 400, y: 12 })
  })

  test('shifts the target column and downstream nodes together', () => {
    const base = emptyStartEnd()
    const log = createFlowNode('log', { x: 160, y: 0 })
    log.id = 'log1'
    const extra = createFlowNode('set', { x: 320, y: 80 })
    extra.id = 'set1'
    const doc: FlowDocument = {
      ...base,
      nodes: [
        ...base.nodes.filter((n) => n.id !== 'end'),
        log,
        extra,
        ...base.nodes.filter((n) => n.id === 'end'),
      ],
      edges: [
        { id: 'e1', source: 'start', target: 'log1', sourceHandle: 'stdout', targetHandle: 'in' },
        { id: 'e2', source: 'log1', target: 'end', sourceHandle: 'stdout', targetHandle: 'in' },
      ],
    }
    const endBefore = doc.nodes.find((n) => n.id === 'end')
    expect(endBefore).toBeTruthy()
    if (!endBefore) return
    const { nodes } = makeRoomOnEdge(doc.nodes, doc.edges, 'start', 'log1', 220)
    expect(nodes.find((n) => n.id === 'log1')?.position.x).toBeGreaterThan(160)
    expect(nodes.find((n) => n.id === 'end')?.position.x).toBeGreaterThan(endBefore.position.x)
    expect(nodes.find((n) => n.id === 'set1')?.position.x).toBeGreaterThan(320)
    expect(nodes.find((n) => n.id === 'start')?.position.x).toBe(0)
  })

  test('descendantNodeIds follows the outgoing chain', () => {
    const ids = descendantNodeIds(
      [
        { id: 'a', source: 'start', target: 'mid' },
        { id: 'b', source: 'mid', target: 'end' },
      ],
      'mid'
    )
    expect([...ids].sort()).toEqual(['end', 'mid'])
  })
})
