import { describe, expect, test } from 'bun:test'
import { collectFlowOptimizeHints } from './ai-optimize-hints'
import { createEmptyFlowDocument } from './document'
import { edge, node } from './templates/helpers'

describe('collectFlowOptimizeHints', () => {
  test('flags for → create as a slow per-row mutation', () => {
    const doc = {
      ...createEmptyFlowDocument({ id: 'f', name: 'slow' }),
      nodes: [
        node('start', 'manual', { x: 0, y: 0 }, { name: 'Start' }),
        node('loop', 'for', { x: 1, y: 0 }, { name: 'Each company', config: { source: '' } }),
        node(
          'row',
          'create',
          { x: 2, y: 0 },
          { name: 'Employee', config: { dataClass: 'Employee' } }
        ),
        node('end', 'end', { x: 3, y: 0 }, { name: 'End' }),
      ],
      edges: [
        edge('e1', 'start', 'loop'),
        { id: 'e2', source: 'loop', target: 'row', sourceHandle: 'item', targetHandle: 'in' },
        edge('e3', 'row', 'end'),
      ],
    }
    const hints = collectFlowOptimizeHints(doc)
    expect(hints.some((h) => h.id.startsWith('loop-mutation:'))).toBe(true)
    expect(hints[0]?.fix).toContain('repeatEach')
  })

  test('flags for → evaluate → buffer → create as a slow mutation', () => {
    const doc = {
      ...createEmptyFlowDocument({ id: 'f', name: 'indirect' }),
      nodes: [
        node('start', 'manual', { x: 0, y: 0 }, { name: 'Start' }),
        node('loop', 'for', { x: 1, y: 0 }, { name: 'Each car', config: { source: '' } }),
        node('pass', 'evaluate', { x: 2, y: 0 }, { name: 'Pass', config: { code: '' } }),
        node('buf', 'opBufferCount', { x: 3, y: 0 }, { name: 'Buffer', config: { count: 25 } }),
        node(
          'row',
          'create',
          { x: 4, y: 0 },
          { name: 'Reservations', config: { dataClass: 'Reservation' } }
        ),
        node('end', 'end', { x: 5, y: 0 }, { name: 'End' }),
      ],
      edges: [
        edge('e1', 'start', 'loop'),
        { id: 'e2', source: 'loop', target: 'pass', sourceHandle: 'item', targetHandle: 'in' },
        edge('e3', 'pass', 'buf'),
        edge('e4', 'buf', 'row'),
        edge('e5', 'row', 'end'),
      ],
    }
    const hints = collectFlowOptimizeHints(doc)
    expect(hints.some((h) => h.id === 'loop-mutation:loop')).toBe(true)
    expect(hints.find((h) => h.id === 'loop-mutation:loop')?.nodeIds).toContain('row')
  })

  test('flags create with count greater than 1', () => {
    const doc = {
      ...createEmptyFlowDocument({ id: 'f', name: 'c' }),
      nodes: [
        node(
          'row',
          'create',
          { x: 0, y: 0 },
          { name: 'Many', config: { dataClass: 'X', count: 50 } }
        ),
      ],
      edges: [],
    }
    const ids = collectFlowOptimizeHints(doc).map((h) => h.id)
    expect(ids).toContain('create-count:row')
  })

  test('flags $pick generate without zip', () => {
    const doc = {
      ...createEmptyFlowDocument({ id: 'f', name: 'p' }),
      nodes: [
        node(
          'gen',
          'generate',
          { x: 0, y: 0 },
          {
            name: 'Staff',
            config: {
              dataClass: 'Employee',
              fields: { comp_id: '{{$pick|from:ds.Company.ID}}' },
              count: 100,
            },
          }
        ),
      ],
      edges: [],
    }
    expect(collectFlowOptimizeHints(doc).some((h) => h.id === 'pick-vs-zip:gen')).toBe(true)
  })
})
