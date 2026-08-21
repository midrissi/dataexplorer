import { describe, expect, it } from 'bun:test'
import {
  applyFlowPatch,
  ensureFlowTriggerConnectivity,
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
  it('appends after the last linked node with beforeNodeId $last', () => {
    const result = applyFlowPatch(sampleFlow(), {
      insert: [{ type: 'log', beforeNodeId: '$last', name: 'Final log', id: 'log_end' }],
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.document.edges.some((e) => e.source === 'log1' && e.target === 'log_end')).toBe(
      true
    )
    expect(result.document.edges.some((e) => e.source === 'log_end' && e.target === 'log1')).toBe(
      false
    )
  })

  it('appends after the last linked node with afterNodeId $last', () => {
    const result = applyFlowPatch(sampleFlow(), {
      insert: [{ type: 'log', afterNodeId: '$last', name: 'Final log', id: 'log_end' }],
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.document.edges.some((e) => e.source === 'log1' && e.target === 'log_end')).toBe(
      true
    )
  })

  it('inserts before the last linked node with $beforeLast', () => {
    const result = applyFlowPatch(sampleFlow(), {
      insert: [{ type: 'timing', beforeNodeId: '$beforeLast', name: 'Timing' }],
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

  it('resolves connect source/target by display name after insert', () => {
    const withGenerate = {
      ...createEmptyFlowDocument({ id: 'f-gen', name: 'Gen' }),
      nodes: [
        node('start', 'manual', { x: 0, y: 0 }, { name: 'Start' }),
        node(
          'generate_employees',
          'generate',
          { x: 200, y: 0 },
          {
            name: 'Generate Employees',
            config: { dataClass: 'Employee', count: 10, fields: {} },
          }
        ),
      ],
      edges: [edge('e1', 'start', 'generate_employees')],
    }
    const result = applyFlowPatch(withGenerate, {
      insert: [
        {
          type: 'for',
          name: 'For Each Employee',
          config: { source: '', item: 'employee' },
        },
        {
          type: 'create',
          name: 'Create User',
          config: { dataClass: 'User', fields: { mail: '{{employee.mail}}' } },
        },
      ],
      connect: [
        {
          source: 'generate_employees',
          target: 'For Each Employee',
          sourceHandle: 'stdout',
          targetHandle: 'in',
        },
        {
          source: 'For Each Employee',
          target: 'Create User',
          sourceHandle: 'item',
          targetHandle: 'in',
        },
      ],
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const forNode = result.document.nodes.find((n) => n.data.name === 'For Each Employee')
    const createNode = result.document.nodes.find((n) => n.data.name === 'Create User')
    expect(forNode?.id).toBe('For_Each_Employee')
    expect(createNode).toBeTruthy()
    expect(
      result.document.edges.some(
        (e) =>
          e.source === 'generate_employees' &&
          e.target === forNode?.id &&
          e.sourceHandle === 'stdout' &&
          e.targetHandle === 'in'
      )
    ).toBe(true)
    expect(
      result.document.edges.some(
        (e) =>
          e.source === forNode?.id &&
          e.target === createNode?.id &&
          e.sourceHandle === 'item' &&
          e.targetHandle === 'in'
      )
    ).toBe(true)
  })

  it('appends an unanchored executable insert after Start on a blank flow', () => {
    const blank = createEmptyFlowDocument({ id: 'f3', name: 'Blank' })
    const result = applyFlowPatch(blank, {
      insert: [
        {
          type: 'query',
          id: 'fetch_employees',
          config: { queries: [{ dataClass: 'Employee', filter: 'firstname begin "M"', top: 5 }] },
        },
      ],
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(
      result.document.edges.some(
        (e) => e.source === 'start' && e.target === 'fetch_employees' && e.targetHandle === 'in'
      )
    ).toBe(true)
  })

  it('chains a second unanchored insert after the previous block', () => {
    const blank = createEmptyFlowDocument({ id: 'f4', name: 'Blank' })
    const first = applyFlowPatch(blank, {
      insert: [
        {
          type: 'query',
          id: 'fetch_employees',
          config: { queries: [{ dataClass: 'Employee', top: 5 }] },
        },
      ],
    })
    expect(first.ok).toBe(true)
    if (!first.ok) return
    const second = applyFlowPatch(first.document, {
      insert: [{ type: 'log', id: 'log_employees', config: { message: '{{inputs.in}}' } }],
    })
    expect(second.ok).toBe(true)
    if (!second.ok) return
    expect(
      second.document.edges.some(
        (e) => e.source === 'fetch_employees' && e.target === 'log_employees'
      )
    ).toBe(true)
    expect(
      second.document.edges.some((e) => e.source === 'start' && e.target === 'fetch_employees')
    ).toBe(true)
  })

  it('does not wire note inserts into the run graph', () => {
    const blank = createEmptyFlowDocument({ id: 'f5', name: 'Blank' })
    const result = applyFlowPatch(blank, {
      insert: [{ type: 'note', id: 'guide', config: { text: 'hello' } }],
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.document.edges.some((e) => e.source === 'guide' || e.target === 'guide')).toBe(
      false
    )
  })

  it('rejects removing Start or End', () => {
    const blank = createEmptyFlowDocument({ id: 'f7', name: 'Blank' })
    const startRm = applyFlowPatch(blank, { remove: ['start'] })
    expect(startRm.ok).toBe(false)
    const endRm = applyFlowPatch(blank, { remove: ['end'] })
    expect(endRm.ok).toBe(false)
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

describe('ensureFlowTriggerConnectivity', () => {
  it('links Start to the root of a disconnected executable chain', () => {
    const disconnected = {
      ...createEmptyFlowDocument({ id: 'f6', name: 'Disconnected' }),
      nodes: [
        node('start', 'manual', { x: -80, y: -80 }, { name: 'Start' }),
        node(
          'fetch_employees',
          'query',
          { x: 0, y: 0 },
          {
            name: 'Fetch Employees',
            config: {
              queries: [
                {
                  port: 'Employee',
                  dataClass: 'Employee',
                  filter: 'firstname begin "M"',
                  top: 5,
                },
              ],
            },
          }
        ),
        node(
          'log_employees',
          'log',
          { x: 280, y: 0 },
          { name: 'Log Employees', config: { message: '{{inputs.in}}' } }
        ),
      ],
      edges: [
        {
          id: 'e1',
          source: 'fetch_employees',
          target: 'log_employees',
          sourceHandle: 'Employee',
          targetHandle: 'in',
        },
      ],
    }
    const fixed = ensureFlowTriggerConnectivity(disconnected)
    expect(
      fixed.edges.some(
        (e) => e.source === 'start' && e.target === 'fetch_employees' && e.targetHandle === 'in'
      )
    ).toBe(true)
    expect(
      fixed.edges.some(
        (e) =>
          e.source === 'fetch_employees' &&
          e.target === 'log_employees' &&
          e.sourceHandle === 'Employee'
      )
    ).toBe(true)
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

  it('repairs a replace payload missing the Start edge', () => {
    const result = parseReplaceDocument({
      schemaVersion: 2,
      id: 'dac19842-78f9-427e-93a2-845be99af2ee',
      name: 'Fetch and Log Employees',
      nodes: [
        {
          id: 'start',
          type: 'manual',
          position: { x: -80, y: -80 },
          data: {
            name: 'Start',
            inputs: [],
            outputs: [{ name: 'stdout' }, { name: 'error' }],
            config: { inputs: [] },
          },
        },
        {
          id: 'fetch_employees',
          type: 'query',
          position: { x: 0, y: 0 },
          data: {
            name: 'Fetch Employees',
            inputs: [{ name: 'in' }],
            outputs: [{ name: 'Employee', label: 'Employee' }, { name: 'error' }],
            config: {
              queries: [
                {
                  port: 'Employee',
                  dataClass: 'Employee',
                  filter: 'firstname begin "M"',
                  top: 5,
                },
              ],
            },
          },
        },
        {
          id: 'log_employees',
          type: 'log',
          position: { x: 280, y: 0 },
          data: {
            name: 'Log Employees',
            inputs: [{ name: 'in' }],
            outputs: [{ name: 'stdout' }, { name: 'error' }],
            config: { message: '{{inputs.in}}', level: 'info' },
          },
        },
      ],
      edges: [
        {
          id: 'e1',
          source: 'fetch_employees',
          target: 'log_employees',
          sourceHandle: 'Employee',
          targetHandle: 'in',
        },
      ],
      variables: [],
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(
      result.document.edges.some(
        (e) => e.source === 'start' && e.target === 'fetch_employees' && e.targetHandle === 'in'
      )
    ).toBe(true)
  })
})
