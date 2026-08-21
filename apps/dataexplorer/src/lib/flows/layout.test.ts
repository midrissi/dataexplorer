import { describe, expect, it } from 'bun:test'
import { layoutFlowDocumentHorizontal } from './layout'
import { FLOW_SCHEMA_VERSION, type FlowDocument } from './types'

function doc(partial: Pick<FlowDocument, 'nodes' | 'edges'>): FlowDocument {
  return {
    schemaVersion: FLOW_SCHEMA_VERSION,
    id: 'test',
    name: 'Test',
    updatedAt: new Date().toISOString(),
    ...partial,
  }
}

describe('layoutFlowDocumentHorizontal', () => {
  it('keeps disconnected notes offset below Start instead of stacking on it', () => {
    const laid = layoutFlowDocumentHorizontal(
      doc({
        nodes: [
          {
            id: 'start',
            type: 'manual',
            position: { x: 0, y: 0 },
            data: {
              name: 'Start',
              inputs: [],
              outputs: [{ name: 'stdout' }],
              config: {},
            },
          },
          {
            id: 'hint',
            type: 'note',
            position: { x: 0, y: 196 },
            data: { name: 'Setup', inputs: [], outputs: [], config: { text: 'hi' } },
          },
          {
            id: 'next',
            type: 'log',
            position: { x: 280, y: 0 },
            data: {
              name: 'Log',
              inputs: [{ name: 'in' }],
              outputs: [{ name: 'stdout' }],
              config: {},
            },
          },
        ],
        edges: [
          {
            id: 'e0',
            source: 'start',
            target: 'next',
            sourceHandle: 'stdout',
            targetHandle: 'in',
          },
        ],
      })
    )

    const start = laid.nodes.find((n) => n.id === 'start')
    const hint = laid.nodes.find((n) => n.id === 'hint')
    const next = laid.nodes.find((n) => n.id === 'next')
    expect(start).toBeDefined()
    expect(hint).toBeDefined()
    expect(next).toBeDefined()
    if (!start || !hint || !next) return

    expect(next.position.x).toBeGreaterThan(start.position.x)
    expect(hint.position.x).toBe(start.position.x)
    expect(hint.position.y - start.position.y).toBe(196)
  })
})
