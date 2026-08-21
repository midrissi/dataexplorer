import { describe, expect, test } from 'bun:test'
import { ensureFlowBoundaries, isFlowBoundaryNode } from './boundaries'
import { createEmptyFlowDocument, parseFlowDocument } from './document'
import type { FlowDocument } from './types'

describe('flow boundaries', () => {
  test('empty document has Start and End linked', () => {
    const doc = createEmptyFlowDocument({ name: 'Test' })
    expect(doc.nodes.some((n) => n.type === 'manual')).toBe(true)
    expect(doc.nodes.some((n) => n.type === 'end')).toBe(true)
    expect(doc.edges.some((e) => e.source === 'start' && e.target === 'end')).toBe(true)
  })

  test('parse adds End and wires terminal when missing', () => {
    const parsed = parseFlowDocument({
      schemaVersion: 2,
      id: 'f1',
      name: 'Legacy',
      nodes: [
        {
          id: 'start',
          type: 'manual',
          position: { x: 0, y: 0 },
          data: { name: 'Start', inputs: [], outputs: [{ name: 'stdout' }], config: {} },
        },
        {
          id: 'log1',
          type: 'log',
          position: { x: 200, y: 0 },
          data: {
            name: 'Log',
            inputs: [{ name: 'in' }],
            outputs: [{ name: 'stdout' }, { name: 'error' }],
            config: { message: 'hi', level: 'info' },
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
    })
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    const end = parsed.document.nodes.find((n) => n.type === 'end')
    expect(end).toBeTruthy()
    expect(parsed.document.edges.some((e) => e.source === 'log1' && e.target === end?.id)).toBe(
      true
    )
  })

  test('isFlowBoundaryNode', () => {
    expect(isFlowBoundaryNode({ type: 'manual' })).toBe(true)
    expect(isFlowBoundaryNode({ type: 'end' })).toBe(true)
    expect(isFlowBoundaryNode({ type: 'log' })).toBe(false)
  })

  test('ensureFlowBoundaries is idempotent', () => {
    const doc = createEmptyFlowDocument({ name: 'A' })
    const again = ensureFlowBoundaries(doc)
    expect(again.nodes.filter((n) => n.type === 'end').length).toBe(1)
    expect(again.nodes.filter((n) => n.type === 'manual').length).toBe(1)
  })

  test('does not duplicate End wiring', () => {
    const base: FlowDocument = createEmptyFlowDocument({ name: 'B' })
    const once = ensureFlowBoundaries(base)
    const twice = ensureFlowBoundaries(once)
    const endId = twice.nodes.find((n) => n.type === 'end')?.id
    expect(twice.edges.filter((e) => e.target === endId).length).toBe(1)
  })
})
