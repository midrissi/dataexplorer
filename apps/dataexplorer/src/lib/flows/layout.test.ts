import { describe, expect, it } from 'bun:test'
import type { Edge, Node } from '@xyflow/react'
import { layoutFlowDocumentHorizontal, layoutFlowElements } from './layout'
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

  it('keeps disconnected notes offset to the left of Start', () => {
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
            id: 'guide',
            type: 'note',
            position: { x: -468, y: 0 },
            width: 420,
            height: 600,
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
    const guide = laid.nodes.find((n) => n.id === 'guide')
    expect(start).toBeDefined()
    expect(guide).toBeDefined()
    if (!start || !guide) return

    expect(guide.position.x - start.position.x).toBe(-468)
    expect(guide.position.y).toBe(start.position.y)
  })
})

describe('layoutFlowElements', () => {
  it('layers a source left of its target when ELK is unavailable', async () => {
    const nodes: Node[] = [
      {
        id: 'start',
        type: 'flowNode',
        position: { x: 400, y: 200 },
        data: {
          nodeType: 'manual',
          name: 'Start',
          inputs: [],
          outputs: [{ name: 'stdout' }],
        },
      },
      {
        id: 'log',
        type: 'flowNode',
        position: { x: 10, y: 10 },
        data: {
          nodeType: 'log',
          name: 'Log',
          inputs: [{ name: 'in' }],
          outputs: [{ name: 'stdout' }, { name: 'error' }],
        },
      },
    ]
    const edges: Edge[] = [
      {
        id: 'e0',
        source: 'start',
        target: 'log',
        sourceHandle: 'stdout',
        targetHandle: 'in',
      },
    ]
    const laid = await layoutFlowElements(nodes, edges)
    const start = laid.find((n) => n.id === 'start')
    const log = laid.find((n) => n.id === 'log')
    expect(start).toBeDefined()
    expect(log).toBeDefined()
    if (!start || !log) return
    expect(log.position.x).toBeGreaterThan(start.position.x)
  })

  it('does not stack two 1-in siblings that share the same source port', async () => {
    const flowNode = (
      id: string,
      position: { x: number; y: number },
      extra?: { outputs?: Array<{ name: string }> }
    ): Node => ({
      id,
      type: 'flowNode',
      position,
      width: 220,
      height: 120,
      measured: { width: 220, height: 120 },
      data: {
        nodeType: 'create',
        name: id,
        inputs: [{ name: 'in' }],
        outputs: extra?.outputs ?? [{ name: 'stdout' }, { name: 'error' }],
      },
    })
    const nodes: Node[] = [
      flowNode('src', { x: 0, y: 200 }, { outputs: [{ name: 'stdout' }, { name: 'error' }] }),
      flowNode('chosen', { x: 400, y: 80 }),
      flowNode('inv', { x: 400, y: 280 }),
      flowNode('join', { x: 800, y: 200 }),
    ]
    const edges: Edge[] = [
      { id: 'e1', source: 'src', target: 'chosen', sourceHandle: 'stdout', targetHandle: 'in' },
      { id: 'e2', source: 'src', target: 'inv', sourceHandle: 'stdout', targetHandle: 'in' },
      { id: 'e3', source: 'chosen', target: 'join', sourceHandle: 'stdout', targetHandle: 'in' },
      { id: 'e4', source: 'inv', target: 'join', sourceHandle: 'stdout', targetHandle: 'in' },
    ]
    const laid = await layoutFlowElements(nodes, edges)
    const chosen = laid.find((n) => n.id === 'chosen')
    const inv = laid.find((n) => n.id === 'inv')
    expect(chosen).toBeDefined()
    expect(inv).toBeDefined()
    if (!chosen || !inv) return
    const dy = Math.abs(chosen.position.y - inv.position.y)
    expect(dy).toBeGreaterThanOrEqual(120)
  })
})
