import { describe, expect, test } from 'bun:test'
import { createEmptyFlowDocument, parseFlowDocument, serializeFlowDocument } from './document'
import { wrapSingleOutput } from './ports'
import { createRunnerControl, runFlowDocument } from './runner'
import { getPath, resolveFlowTemplates } from './templates'
import type { FlowDocument, FlowIoResponse, FlowNode } from './types'
import { FLOW_SCHEMA_VERSION } from './types'

describe('flow document', () => {
  test('round-trips serialize/parse', () => {
    const doc = createEmptyFlowDocument({ name: 'Test' })
    const json = serializeFlowDocument(doc)
    const parsed = parseFlowDocument(JSON.parse(json))
    expect(parsed.ok).toBe(true)
    if (parsed.ok) {
      expect(parsed.document.name).toBe('Test')
      expect(parsed.document.nodes[0]?.type).toBe('manual')
      expect(parsed.document.schemaVersion).toBe(FLOW_SCHEMA_VERSION)
      expect(parsed.document.nodes[0]?.data.outputs?.[0]?.name).toBe('stdout')
    }
  })

  test('migrates schema v1 and seeds default ports', () => {
    const parsed = parseFlowDocument({
      schemaVersion: 1,
      id: 'x',
      name: 'y',
      nodes: [
        { id: 'http', type: 'http', position: { x: 0, y: 0 }, data: { name: 'H', config: {} } },
      ],
      edges: [],
    })
    expect(parsed.ok).toBe(true)
    if (parsed.ok) {
      expect(parsed.document.schemaVersion).toBe(2)
      expect(parsed.document.nodes[0]?.data.inputs?.[0]?.name).toBe('in')
      expect(parsed.document.nodes[0]?.data.outputs?.[0]?.name).toBe('stdout')
    }
  })

  test('rejects bad schema', () => {
    const parsed = parseFlowDocument({
      schemaVersion: 99,
      id: 'x',
      name: 'y',
      nodes: [],
      edges: [],
    })
    expect(parsed.ok).toBe(false)
  })
})

describe('resolveFlowTemplates', () => {
  test('resolves env and vars', () => {
    const map = new Map([
      ['datasetSize', 'Tiny'],
      ['vars.nbCars', '200'],
    ])
    expect(resolveFlowTemplates('size={{datasetSize}} cars={{vars.nbCars}}', map).text).toBe(
      'size=Tiny cars=200'
    )
  })

  test('leaves $files intact', () => {
    const r = resolveFlowTemplates('{{$files.photos/a.jpg}}', new Map())
    expect(r.text).toBe('{{$files.photos/a.jpg}}')
  })

  test('resolves nested nodes.output[n] and named stdout', () => {
    const ctx = {
      nodes: {
        http: {
          output: [{ status: 200, body: 'ok' }],
          input: [],
          inputs: {},
          stdout: { status: 200, body: 'ok' },
        },
      },
    }
    expect(resolveFlowTemplates('{{nodes.http.stdout.status}}', ctx).text).toBe('200')
    expect(resolveFlowTemplates('{{nodes.http.output[0].status}}', ctx).text).toBe('200')
    expect(resolveFlowTemplates('{{nodes.http.output.0.body}}', ctx).text).toBe('ok')
  })

  test('resolves inbound wire inputs.in paths', () => {
    const ctx = {
      inputs: { in: { status: 204, body: null } },
      input: [{ status: 204, body: null }],
    }
    expect(resolveFlowTemplates('{{inputs.in.status}}', ctx).text).toBe('204')
    expect(resolveFlowTemplates('{{input[0].status}}', ctx).text).toBe('204')
  })
})

describe('getPath', () => {
  test('supports bracket and dotted indices', () => {
    const root = { nodes: { a: { output: [{ x: 1 }, { x: 2 }] } } }
    expect(getPath(root, 'nodes.a.output[1].x')).toBe(2)
    expect(getPath(root, 'nodes.a.output.0.x')).toBe(1)
  })
})

describe('runFlowDocument', () => {
  test('runs set → log → done', async () => {
    const doc: FlowDocument = {
      schemaVersion: FLOW_SCHEMA_VERSION,
      id: 't1',
      name: 'simple',
      updatedAt: new Date().toISOString(),
      nodes: [
        {
          id: 's',
          type: 'manual',
          position: { x: 0, y: 0 },
          data: { name: 'Start', config: {} },
        },
        {
          id: 'set',
          type: 'set',
          position: { x: 0, y: 40 },
          data: {
            name: 'Set',
            config: { assignments: [{ key: 'hello', value: 'world' }] },
          },
        },
        {
          id: 'log',
          type: 'log',
          position: { x: 0, y: 80 },
          data: { name: 'Log', config: { message: 'hi {{vars.hello}}' } },
        },
      ],
      edges: [
        { id: 'e1', source: 's', target: 'set' },
        { id: 'e2', source: 'set', target: 'log' },
      ],
    }

    const logs: string[] = []
    const control = createRunnerControl()
    const result = await runFlowDocument(
      doc,
      {
        invokeIo: async (req) =>
          ({ id: req.id ?? '1', ok: true, result: null }) satisfies FlowIoResponse,
        onProgress: () => {},
        onLog: (e) => logs.push(e.message),
        control,
      },
      { runId: 'run-1', env: {} }
    )
    expect(result.status).toBe('done')
    expect(logs.some((m) => m.includes('hi world'))).toBe(true)
  })

  test('templates read named and indexed http output', async () => {
    const doc: FlowDocument = {
      schemaVersion: FLOW_SCHEMA_VERSION,
      id: 't-http',
      name: 'http-path',
      updatedAt: new Date().toISOString(),
      nodes: [
        {
          id: 's',
          type: 'manual',
          position: { x: 0, y: 0 },
          data: { name: 'Start', config: {} },
        },
        {
          id: 'http',
          type: 'http',
          position: { x: 0, y: 40 },
          data: {
            name: 'HTTP',
            config: { method: 'GET', path: '/rest/$info' },
          },
        },
        {
          id: 'log',
          type: 'log',
          position: { x: 0, y: 80 },
          data: {
            name: 'Log',
            config: {
              message: '{{inputs.in.status}}-{{nodes.http.stdout.status}}',
            },
          },
        },
      ],
      edges: [
        { id: 'e1', source: 's', target: 'http', sourceHandle: 'stdout', targetHandle: 'in' },
        { id: 'e2', source: 'http', target: 'log', sourceHandle: 'stdout', targetHandle: 'in' },
      ],
    }
    const logs: string[] = []
    const outputs: Record<string, unknown> = {}
    const control = createRunnerControl()
    const result = await runFlowDocument(
      doc,
      {
        invokeIo: async (req) => {
          if (req.kind === 'http') {
            return { id: req.id ?? '1', ok: true, result: { status: 200, body: {} } }
          }
          return { id: req.id ?? '1', ok: true }
        },
        onProgress: (p) => {
          if (p.nodeOutputs) Object.assign(outputs, p.nodeOutputs)
        },
        onLog: (e) => logs.push(e.message),
        control,
      },
      { runId: 'run-http' }
    )
    expect(result.status).toBe('done')
    expect(logs).toContain('200-200')
    const httpOut = outputs.http as { stdout?: { status?: number }; output?: unknown[] }
    expect(httpOut.stdout?.status).toBe(200)
    const firstOut = httpOut.output?.[0] as { status: number } | undefined
    expect(firstOut?.status).toBe(200)
  })

  test('if branches on expression', async () => {
    const doc: FlowDocument = {
      schemaVersion: FLOW_SCHEMA_VERSION,
      id: 't2',
      name: 'if',
      updatedAt: new Date().toISOString(),
      nodes: [
        {
          id: 's',
          type: 'manual',
          position: { x: 0, y: 0 },
          data: { name: 'Start', config: {} },
        },
        {
          id: 'iff',
          type: 'if',
          position: { x: 0, y: 40 },
          data: { name: 'If', config: { expression: '1 + 1 === 2' } },
        },
        {
          id: 'yes',
          type: 'log',
          position: { x: -80, y: 100 },
          data: { name: 'Yes', config: { message: 'yes' } },
        },
        {
          id: 'no',
          type: 'log',
          position: { x: 80, y: 100 },
          data: { name: 'No', config: { message: 'no' } },
        },
      ],
      edges: [
        { id: 'e1', source: 's', target: 'iff' },
        { id: 'e2', source: 'iff', target: 'yes', sourceHandle: 'true' },
        { id: 'e3', source: 'iff', target: 'no', sourceHandle: 'false' },
      ],
    }
    const logs: string[] = []
    const control = createRunnerControl()
    const result = await runFlowDocument(
      doc,
      {
        invokeIo: async (req) => ({ id: req.id ?? '1', ok: true }),
        onProgress: () => {},
        onLog: (e) => logs.push(e.message),
        control,
      },
      { runId: 'run-2' }
    )
    expect(result.status).toBe('done')
    expect(logs).toContain('yes')
    expect(logs).not.toContain('no')
  })

  test('stop cancels mid-run', async () => {
    const doc: FlowDocument = {
      schemaVersion: FLOW_SCHEMA_VERSION,
      id: 't3',
      name: 'stop',
      updatedAt: new Date().toISOString(),
      nodes: [
        {
          id: 's',
          type: 'manual',
          position: { x: 0, y: 0 },
          data: { name: 'Start', config: {} },
        },
        {
          id: 'd',
          type: 'delay',
          position: { x: 0, y: 40 },
          data: { name: 'Delay', config: { ms: 5000 } },
        },
        {
          id: 'log',
          type: 'log',
          position: { x: 0, y: 80 },
          data: { name: 'Log', config: { message: 'after' } },
        },
      ],
      edges: [
        { id: 'e1', source: 's', target: 'd' },
        { id: 'e2', source: 'd', target: 'log' },
      ],
    }
    const control = createRunnerControl()
    const promise = runFlowDocument(
      doc,
      {
        invokeIo: async (req) => ({ id: req.id ?? '1', ok: true }),
        onProgress: () => {},
        onLog: () => {},
        control,
      },
      { runId: 'run-3' }
    )
    await new Promise((r) => setTimeout(r, 30))
    control.stop()
    const result = await promise
    expect(result.status).toBe('cancelled')
  })

  test('skips disabled nodes', async () => {
    const doc: FlowDocument = {
      schemaVersion: FLOW_SCHEMA_VERSION,
      id: 't4',
      name: 'skip',
      updatedAt: new Date().toISOString(),
      nodes: [
        {
          id: 's',
          type: 'manual',
          position: { x: 0, y: 0 },
          data: { name: 'Start', config: {} },
        },
        {
          id: 'skip',
          type: 'log',
          position: { x: 0, y: 40 },
          data: { name: 'Skip', disabled: true, config: { message: 'nope' } },
        },
        {
          id: 'ok',
          type: 'log',
          position: { x: 0, y: 80 },
          data: { name: 'Ok', config: { message: 'ok' } },
        },
      ],
      edges: [
        { id: 'e1', source: 's', target: 'skip' },
        { id: 'e2', source: 'skip', target: 'ok' },
      ],
    }
    const logs: string[] = []
    const control = createRunnerControl()
    await runFlowDocument(
      doc,
      {
        invokeIo: async (req) => ({ id: req.id ?? '1', ok: true }),
        onProgress: () => {},
        onLog: (e) => logs.push(e.message),
        control,
      },
      { runId: 'run-4' }
    )
    expect(logs).toEqual(['ok'])
  })

  test('for loop wires current item (not full array) and maps branch outputs', async () => {
    const doc: FlowDocument = {
      schemaVersion: FLOW_SCHEMA_VERSION,
      id: 't-for',
      name: 'for-map',
      updatedAt: new Date().toISOString(),
      nodes: [
        {
          id: 's',
          type: 'manual',
          position: { x: 0, y: 0 },
          data: { name: 'Start', config: {} },
        },
        {
          id: 'loop',
          type: 'for',
          position: { x: 0, y: 40 },
          data: { name: 'for', config: { source: '3' } },
        },
        {
          id: 'log',
          type: 'log',
          position: { x: 200, y: 40 },
          data: { name: 'log', config: { message: '' } },
        },
        {
          id: 'after',
          type: 'log',
          position: { x: 0, y: 120 },
          data: {
            name: 'after',
            config: { message: '{{nodes.loop.items}}' },
          },
        },
      ],
      edges: [
        { id: 'e1', source: 's', target: 'loop' },
        { id: 'e2', source: 'loop', target: 'log', sourceHandle: 'item', targetHandle: 'in' },
        { id: 'e3', source: 'loop', target: 'after', sourceHandle: 'done', targetHandle: 'in' },
      ],
    }
    const logs: string[] = []
    const outputs: Record<string, unknown> = {}
    const control = createRunnerControl()
    const result = await runFlowDocument(
      doc,
      {
        invokeIo: async (req) => ({ id: req.id ?? '1', ok: true }),
        onProgress: (p) => {
          if (p.nodeOutputs) Object.assign(outputs, p.nodeOutputs)
        },
        onLog: (e) => logs.push(e.message),
        control,
      },
      { runId: 'run-for' }
    )
    expect(result.status).toBe('done')
    // Each iteration logs the current element (0,1,2), not the whole array.
    expect(logs.slice(0, 3)).toEqual(['0', '1', '2'])
    const loopOut = outputs.loop as {
      item?: unknown
      index?: number
      items?: unknown
      done?: unknown
    }
    // After completion, items/done hold mapped log messages (map return).
    expect(loopOut.items).toEqual(['0', '1', '2'])
    expect(loopOut.done).toEqual(['0', '1', '2'])
    expect(logs.some((m) => m.includes('0') && m.includes('1') && m.includes('2'))).toBe(true)
  })

  test('for loop exposes index and source items during iteration', async () => {
    const doc: FlowDocument = {
      schemaVersion: FLOW_SCHEMA_VERSION,
      id: 't-for-idx',
      name: 'for-index',
      updatedAt: new Date().toISOString(),
      nodes: [
        {
          id: 's',
          type: 'manual',
          position: { x: 0, y: 0 },
          data: { name: 'Start', config: {} },
        },
        {
          id: 'loop',
          type: 'for',
          position: { x: 0, y: 40 },
          data: { name: 'for', config: { source: '[10,20]' } },
        },
        {
          id: 'log',
          type: 'log',
          position: { x: 200, y: 40 },
          data: {
            name: 'log',
            config: { message: '{{index}}:{{item}}:{{nodes.loop.items}}' },
          },
        },
      ],
      edges: [
        { id: 'e1', source: 's', target: 'loop' },
        { id: 'e2', source: 'loop', target: 'log', sourceHandle: 'item', targetHandle: 'in' },
      ],
    }
    const logs: string[] = []
    const control = createRunnerControl()
    const result = await runFlowDocument(
      doc,
      {
        invokeIo: async (req) => ({ id: req.id ?? '1', ok: true }),
        onProgress: () => {},
        onLog: (e) => logs.push(e.message),
        control,
      },
      { runId: 'run-for-idx' }
    )
    expect(result.status).toBe('done')
    expect(logs).toEqual(['0:10:[10,20]', '1:20:[10,20]'])
  })

  test('wrapSingleOutput mirrors stdout', () => {
    const node: FlowNode = {
      id: 'n',
      type: 'http',
      position: { x: 0, y: 0 },
      data: {
        name: 'H',
        outputs: [{ name: 'stdout' }],
        inputs: [{ name: 'in' }],
        config: {},
      },
    }
    const result = wrapSingleOutput(node, { status: 201 }, { input: [1], inputs: { in: 1 } })
    expect(result.output[0]).toEqual({ status: 201 })
    expect(result.stdout).toEqual({ status: 201 })
    expect(result.input[0]).toBe(1)
  })
})
