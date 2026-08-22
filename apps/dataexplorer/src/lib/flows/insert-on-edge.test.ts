import { describe, expect, test } from 'bun:test'
import { createFlowNode } from './create-node'
import { createEmptyFlowDocument } from './document'
import { insertFlowNodeOnEdge, moveFlowNodeOntoEdge } from './insert-on-edge'
import { FLOW_INSERT_GAP, flowNodeWidth } from './make-room'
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

  test('places the block in the opened gap and keeps drop Y', () => {
    const result = insertFlowNodeOnEdge(docWithEdge(), 'e-end', 'delay', { x: 240, y: 18 })
    expect(result).not.toBeNull()
    if (!result) return
    const node = result.document.nodes.find((n) => n.id === result.nodeId)
    const log = result.document.nodes.find((n) => n.id === 'log1')
    const end = result.document.nodes.find((n) => n.id === 'end')
    expect(node && log && end).toBeTruthy()
    if (!node || !log || !end) return
    expect(node.position.y).toBe(18)
    expect(node.position.x).toBeGreaterThan(log.position.x)
    expect(node.position.x).toBeLessThan(end.position.x)
    expect(end.position.x).toBeGreaterThan(320)
  })

  test('makes room between Start and End on a tight empty flow', () => {
    const base = createEmptyFlowDocument({ id: 'f2', name: 'Empty' })
    const result = insertFlowNodeOnEdge(base, 'e-start-end', 'generate')
    expect(result).not.toBeNull()
    if (!result) return
    const start = result.document.nodes.find((n) => n.id === 'start')
    const inserted = result.document.nodes.find((n) => n.id === result.nodeId)
    const end = result.document.nodes.find((n) => n.id === 'end')
    expect(start && inserted && end).toBeTruthy()
    if (!start || !inserted || !end) return
    expect(inserted.position.x).toBeGreaterThan(start.position.x)
    expect(inserted.position.x + flowNodeWidth(inserted) + FLOW_INSERT_GAP).toBeLessThanOrEqual(
      end.position.x
    )
    expect(end.position.x).toBeGreaterThan(320)
  })

  test('returns null for missing edge', () => {
    expect(insertFlowNodeOnEdge(docWithEdge(), 'missing', 'log')).toBeNull()
  })
})

describe('moveFlowNodeOntoEdge', () => {
  test('splices a disconnected node onto Start→End at the drop Y', () => {
    const base = createEmptyFlowDocument({ id: 'f3', name: 'Move' })
    const set = createFlowNode('set', { x: 40, y: 160 })
    set.id = 'set1'
    const result = moveFlowNodeOntoEdge(
      { ...base, nodes: [...base.nodes, set] },
      'set1',
      'e-start-end',
      { x: 100, y: 12 }
    )
    expect(result).not.toBeNull()
    if (!result) return
    const moved = result.document.nodes.find((n) => n.id === 'set1')
    const end = result.document.nodes.find((n) => n.id === 'end')
    expect(result.document.edges.some((e) => e.source === 'start' && e.target === 'set1')).toBe(
      true
    )
    expect(result.document.edges.some((e) => e.source === 'set1' && e.target === 'end')).toBe(true)
    expect(result.document.edges.some((e) => e.source === 'start' && e.target === 'end')).toBe(
      false
    )
    expect(moved?.position.y).toBe(12)
    expect(end?.position.x).toBeGreaterThan(320)
  })

  test('heals a 1-in/1-out chain when the node moves onto another wire', () => {
    const base = createEmptyFlowDocument({ id: 'f4', name: 'Heal' })
    const log = createFlowNode('log', { x: 160, y: 200 })
    log.id = 'log1'
    const delay = createFlowNode('delay', { x: 0, y: 200 })
    delay.id = 'delay1'
    const extra = createFlowNode('set', { x: 320, y: 200 })
    extra.id = 'set1'
    const doc: FlowDocument = {
      ...base,
      nodes: [...base.nodes, delay, log, extra],
      edges: [
        ...base.edges,
        {
          id: 'e-dl',
          source: 'delay1',
          target: 'log1',
          sourceHandle: 'stdout',
          targetHandle: 'in',
        },
        { id: 'e-ls', source: 'log1', target: 'set1', sourceHandle: 'stdout', targetHandle: 'in' },
      ],
    }
    const result = moveFlowNodeOntoEdge(doc, 'log1', 'e-start-end')
    expect(result).not.toBeNull()
    if (!result) return
    expect(result.document.edges.some((e) => e.source === 'delay1' && e.target === 'set1')).toBe(
      true
    )
    expect(result.document.edges.some((e) => e.source === 'start' && e.target === 'log1')).toBe(
      true
    )
    expect(result.document.edges.some((e) => e.source === 'log1' && e.target === 'end')).toBe(true)
    expect(result.document.edges.some((e) => e.source === 'delay1' && e.target === 'log1')).toBe(
      false
    )
  })

  test('rejects Start/End/note, incident edges, and missing ids', () => {
    const doc = docWithEdge()
    expect(moveFlowNodeOntoEdge(doc, 'start', 'e-end')).toBeNull()
    expect(moveFlowNodeOntoEdge(doc, 'end', 'e-mid')).toBeNull()
    expect(moveFlowNodeOntoEdge(doc, 'log1', 'e-mid')).toBeNull()
    expect(moveFlowNodeOntoEdge(doc, 'log1', 'e-end')).toBeNull()
    expect(moveFlowNodeOntoEdge(doc, 'missing', 'e-mid')).toBeNull()
    expect(moveFlowNodeOntoEdge(doc, 'log1', 'missing')).toBeNull()
  })
})
