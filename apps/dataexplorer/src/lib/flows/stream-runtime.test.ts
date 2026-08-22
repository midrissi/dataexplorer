import { describe, expect, test } from 'bun:test'
import { ensureNodePorts } from './ports'
import {
  buildInputObservables,
  createPortSubjects,
  forBodyTargets,
  portsWithPrimaryInbound,
} from './stream-runtime'
import type { FlowDocument } from './types'
import { FLOW_SCHEMA_VERSION } from './types'

describe('stream-runtime', () => {
  test('creates subjects for every output port', () => {
    const doc: FlowDocument = {
      schemaVersion: FLOW_SCHEMA_VERSION,
      id: 'g',
      name: 'g',
      updatedAt: new Date().toISOString(),
      nodes: [
        ensureNodePorts({
          id: 'a',
          type: 'log',
          position: { x: 0, y: 0 },
          data: { name: 'A', config: {} },
        }),
      ],
      edges: [],
    }
    const subjects = createPortSubjects(doc)
    expect(subjects.get('a')?.has('stdout')).toBe(true)
  })

  test('merges multiple inbound edges onto one input port', () => {
    const doc: FlowDocument = {
      schemaVersion: FLOW_SCHEMA_VERSION,
      id: 'g',
      name: 'g',
      updatedAt: new Date().toISOString(),
      nodes: [
        ensureNodePorts({
          id: 'a',
          type: 'log',
          position: { x: 0, y: 0 },
          data: { name: 'A', config: {} },
        }),
        ensureNodePorts({
          id: 'b',
          type: 'log',
          position: { x: 0, y: 40 },
          data: { name: 'B', config: {} },
        }),
        ensureNodePorts({
          id: 'm',
          type: 'opMerge',
          position: { x: 0, y: 80 },
          data: {
            name: 'M',
            inputs: [{ name: 'in' }, { name: 'in2' }],
            outputs: [{ name: 'stdout' }],
            config: {},
          },
        }),
      ],
      edges: [
        { id: 'e1', source: 'a', target: 'm', sourceHandle: 'stdout', targetHandle: 'in' },
        { id: 'e2', source: 'b', target: 'm', sourceHandle: 'stdout', targetHandle: 'in2' },
      ],
    }
    const subjects = createPortSubjects(doc)
    const latest = new Map()
    const inputs = buildInputObservables(doc, subjects, latest)
    expect(inputs.get('m')?.in).toBeDefined()
    expect(inputs.get('m')?.in2).toBeDefined()
  })

  test('omits unwired input ports so combineLatest can run with partial ports', () => {
    const doc: FlowDocument = {
      schemaVersion: FLOW_SCHEMA_VERSION,
      id: 'g',
      name: 'g',
      updatedAt: new Date().toISOString(),
      nodes: [
        ensureNodePorts({
          id: 'a',
          type: 'log',
          position: { x: 0, y: 0 },
          data: { name: 'A', config: {} },
        }),
        ensureNodePorts({
          id: 'cl',
          type: 'opCombineLatest',
          position: { x: 0, y: 40 },
          data: {
            name: 'CL',
            inputs: [{ name: 'in' }, { name: 'in2' }, { name: 'in3' }],
            outputs: [{ name: 'stdout' }],
            config: {},
          },
        }),
      ],
      edges: [{ id: 'e1', source: 'a', target: 'cl', sourceHandle: 'stdout', targetHandle: 'in' }],
    }
    const subjects = createPortSubjects(doc)
    const inputs = buildInputObservables(doc, subjects, new Map())
    expect(inputs.get('cl')?.in).toBeDefined()
    expect(inputs.get('cl')?.in2).toBeUndefined()
    expect(inputs.get('cl')?.in3).toBeUndefined()
  })

  test('forBodyTargets lists unique body successors', () => {
    const doc: FlowDocument = {
      schemaVersion: FLOW_SCHEMA_VERSION,
      id: 'g',
      name: 'g',
      updatedAt: new Date().toISOString(),
      nodes: [],
      edges: [
        { id: 'e1', source: 'loop', target: 'log', sourceHandle: 'item' },
        { id: 'e2', source: 'loop', target: 'log', sourceHandle: 'index' },
        { id: 'e3', source: 'loop', target: 'after', sourceHandle: 'done' },
      ],
    }
    expect(forBodyTargets(doc, 'loop')).toEqual(['log'])
  })

  test('portsWithPrimaryInbound pins the triggering value on a single in port', () => {
    const node = ensureNodePorts({
      id: 'log',
      type: 'log',
      position: { x: 0, y: 0 },
      data: { name: 'Log', config: {} },
    })
    const pinned = portsWithPrimaryInbound(
      node,
      { input: [{ overwritten: true }], inputs: { in: { overwritten: true } } },
      { created: true, entitySetId: 'SET' }
    )
    expect(pinned.inputs.in).toEqual({ created: true, entitySetId: 'SET' })
    expect(pinned.input[0]).toEqual({ created: true, entitySetId: 'SET' })
  })
})
