import { describe, expect, test } from 'bun:test'
import { createEmptyFlowDocument, parseFlowDocument, serializeFlowDocument } from './document'
import { wrapSingleOutput } from './ports'
import { createRunnerControl, runFlowDocument } from './runner'
import { getPath, resolveFlowTemplates } from './templates'
import type { FlowDocument, FlowIoResponse, FlowNode } from './types'
import { FLOW_SCHEMA_VERSION } from './types'
import { isVerboseNodeLogPayload } from './verbose-log'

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
      const http = parsed.document.nodes.find((n) => n.id === 'http')
      expect(http?.data.inputs?.[0]?.name).toBe('in')
      expect(http?.data.outputs?.[0]?.name).toBe('stdout')
      expect(parsed.document.nodes.some((n) => n.type === 'manual')).toBe(true)
      expect(parsed.document.nodes.some((n) => n.type === 'end')).toBe(true)
    }
  })

  test('migrates random nodes to inject with faker number payload', () => {
    const parsed = parseFlowDocument({
      schemaVersion: FLOW_SCHEMA_VERSION,
      id: 'x',
      name: 'y',
      nodes: [
        {
          id: 'r',
          type: 'random',
          position: { x: 0, y: 0 },
          data: { name: 'Roll', config: { min: 1, max: 6, integer: true } },
        },
      ],
      edges: [],
    })
    expect(parsed.ok).toBe(true)
    if (parsed.ok) {
      const node = parsed.document.nodes.find((n) => n.id === 'r')
      expect(node?.type).toBe('inject')
      expect(node?.data.name).toBe('Roll')
      expect(node?.data.config).toEqual({
        payloadType: 'number',
        payload: '{{$faker.number.int | between:1,6}}',
        delayMs: 0,
      })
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
    expect(getPath(root, 'nodes.a.output.length')).toBe(2)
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

  test('verbose mode logs pending then completed rows per block', async () => {
    const doc: FlowDocument = {
      schemaVersion: FLOW_SCHEMA_VERSION,
      id: 't-verbose',
      name: 'verbose',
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
      ],
      edges: [{ id: 'e1', source: 's', target: 'set' }],
    }
    const logs: { id: string; data?: unknown }[] = []
    const control = createRunnerControl()
    const result = await runFlowDocument(
      doc,
      {
        invokeIo: async (req) =>
          ({ id: req.id ?? '1', ok: true, result: null }) satisfies FlowIoResponse,
        onProgress: () => {},
        onLog: (e) => {
          if (e.id) logs.push({ id: e.id, data: e.data })
        },
        control,
      },
      { runId: 'run-verbose', env: {}, verbose: true }
    )
    expect(result.status).toBe('done')
    const verboseLogs = logs.filter((row) => isVerboseNodeLogPayload(row.data))
    expect(verboseLogs.length).toBeGreaterThanOrEqual(1)
    const last = verboseLogs.find(
      (row) => isVerboseNodeLogPayload(row.data) && row.data.phase === 'done'
    )
    expect(last).toBeTruthy()
    if (last && isVerboseNodeLogPayload(last.data)) {
      expect(typeof last.data.durationMs).toBe('number')
    }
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

  test('if branches on inbound item.pass', async () => {
    const doc: FlowDocument = {
      schemaVersion: FLOW_SCHEMA_VERSION,
      id: 't2-item',
      name: 'if-item',
      updatedAt: new Date().toISOString(),
      nodes: [
        {
          id: 's',
          type: 'manual',
          position: { x: 0, y: 0 },
          data: { name: 'Start', config: {} },
        },
        {
          id: 'score',
          type: 'evaluate',
          position: { x: 0, y: 40 },
          data: {
            name: 'Score',
            config: {
              code: `async function main() {
  return { pass: true, score: 75 }
}`,
            },
          },
        },
        {
          id: 'iff',
          type: 'if',
          position: { x: 0, y: 80 },
          data: { name: 'If', config: { expression: 'Boolean(item?.pass)' } },
        },
        {
          id: 'yes',
          type: 'log',
          position: { x: -80, y: 140 },
          data: { name: 'Yes', config: { message: 'yes' } },
        },
        {
          id: 'no',
          type: 'log',
          position: { x: 80, y: 140 },
          data: { name: 'No', config: { message: 'no' } },
        },
      ],
      edges: [
        { id: 'e1', source: 's', target: 'score' },
        { id: 'e2', source: 'score', target: 'iff' },
        { id: 'e3', source: 'iff', target: 'yes', sourceHandle: 'true' },
        { id: 'e4', source: 'iff', target: 'no', sourceHandle: 'false' },
      ],
    }
    const logs: string[] = []
    const result = await runFlowDocument(
      doc,
      {
        invokeIo: async (req) => ({ id: req.id ?? '1', ok: true }),
        onProgress: () => {},
        onLog: (e) => logs.push(e.message),
        control: createRunnerControl(),
      },
      { runId: 'run-2-item' }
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

  test('for loop collect:false emits iteration count on done', async () => {
    const doc: FlowDocument = {
      schemaVersion: FLOW_SCHEMA_VERSION,
      id: 't-for-nocollect',
      name: 'for-nocollect',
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
          data: { name: 'for', config: { source: '[1,2,3]', collect: false } },
        },
        {
          id: 'log',
          type: 'log',
          position: { x: 200, y: 40 },
          data: { name: 'log', config: { message: '{{item}}' } },
        },
      ],
      edges: [
        { id: 'e1', source: 's', target: 'loop' },
        { id: 'e2', source: 'loop', target: 'log', sourceHandle: 'item', targetHandle: 'in' },
      ],
    }
    const outputs: Record<string, unknown> = {}
    const result = await runFlowDocument(
      doc,
      {
        invokeIo: async (req) => ({ id: req.id ?? '1', ok: true }),
        onProgress: (p) => {
          if (p.nodeOutputs) Object.assign(outputs, p.nodeOutputs)
        },
        onLog: () => {},
        control: createRunnerControl(),
      },
      { runId: 'run-for-nc' }
    )
    expect(result.status).toBe('done')
    const loopOut = outputs.loop as { done?: { iterations: number } }
    expect(loopOut.done).toEqual({ iterations: 3 })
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

  test('for loop iterates query entities from In port', async () => {
    const doc: FlowDocument = {
      schemaVersion: FLOW_SCHEMA_VERSION,
      id: 't-for-entities',
      name: 'for-entities',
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
            name: 'query-like',
            config: {
              path: 'vars.page',
              value: JSON.stringify({
                entities: [
                  { ID: 1, Name: 'A' },
                  { ID: 2, Name: 'B' },
                ],
                __COUNT: 2,
              }),
            },
          },
        },
        {
          id: 'loop',
          type: 'for',
          position: { x: 200, y: 40 },
          // leftover count source must not win over wired entities
          data: { name: 'for', config: { source: '99' } },
        },
        {
          id: 'log',
          type: 'log',
          position: { x: 400, y: 40 },
          data: { name: 'log', config: { message: '{{item.Name}}' } },
        },
      ],
      edges: [
        { id: 'e1', source: 's', target: 'set' },
        { id: 'e2', source: 'set', target: 'loop', sourceHandle: 'stdout', targetHandle: 'in' },
        { id: 'e3', source: 'loop', target: 'log', sourceHandle: 'item', targetHandle: 'in' },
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
      { runId: 'run-for-entities' }
    )
    expect(result.status).toBe('done')
    expect(logs).toEqual(['A', 'B'])
  })

  test('log keeps generate entityset when for.item also feeds the same in port', async () => {
    const created = {
      dataclass: 'User',
      created: true,
      count: 2,
      entities: [
        { __KEY: '131', __DATACLASS: 'User', id: 131 },
        { __KEY: '132', __DATACLASS: 'User', id: 132 },
      ],
      entitySetId: 'GEN-SET',
      __ENTITYSET: '/rest/User/$entityset/GEN-SET',
      __entityModel: 'User',
      pagination: { page: 1, limit: 2, total: 2, hasNext: false, hasPrev: false },
    }
    const doc: FlowDocument = {
      schemaVersion: FLOW_SCHEMA_VERSION,
      id: 't-log-entityset',
      name: 'log-entityset',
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
            name: 'generate',
            config: { path: 'vars.created', value: JSON.stringify(created) },
          },
        },
        {
          id: 'loop',
          type: 'for',
          position: { x: 200, y: 80 },
          data: { name: 'for', config: { source: '' } },
        },
        {
          id: 'log',
          type: 'log',
          position: { x: 400, y: 40 },
          data: { name: 'log', config: { message: '{{inputs.in}}' } },
        },
      ],
      edges: [
        { id: 'e1', source: 's', target: 'set' },
        { id: 'e2', source: 'set', target: 'log', sourceHandle: 'stdout', targetHandle: 'in' },
        { id: 'e3', source: 'set', target: 'loop', sourceHandle: 'stdout', targetHandle: 'in' },
        { id: 'e4', source: 'loop', target: 'log', sourceHandle: 'item', targetHandle: 'in' },
      ],
    }
    const logs: unknown[] = []
    const result = await runFlowDocument(
      doc,
      {
        invokeIo: async (req) => ({ id: req.id ?? '1', ok: true }),
        onProgress: () => {},
        onLog: (e) => {
          if (e.nodeId === 'log') logs.push(e.data)
        },
        control: createRunnerControl(),
      },
      { runId: 'run-log-entityset' }
    )
    expect(result.status).toBe('done')
    expect(logs).toHaveLength(3)
    expect(logs[0]).toMatchObject({ created: true, entitySetId: 'GEN-SET', count: 2 })
    expect(logs[1]).toMatchObject({ __KEY: '131' })
    expect(logs[2]).toMatchObject({ __KEY: '132' })
  })

  test('for expands incomplete bulk-create selection via fetchAllEntities', async () => {
    const doc: FlowDocument = {
      schemaVersion: FLOW_SCHEMA_VERSION,
      id: 't-for-created-pages',
      name: 'for-created-pages',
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
            name: 'created',
            config: {
              path: 'vars.created',
              value: JSON.stringify({
                dataclass: 'Employee',
                created: true,
                count: 3,
                entities: [{ firstname: 'OnlyFirstPage', __KEY: '1' }],
                pagination: { page: 1, limit: 1, total: 3, hasNext: true },
                entitySetId: 'CREATED-ES',
                __entityModel: 'Employee',
              }),
            },
          },
        },
        {
          id: 'loop',
          type: 'for',
          position: { x: 200, y: 40 },
          data: { name: 'for', config: { source: '' } },
        },
        {
          id: 'log',
          type: 'log',
          position: { x: 400, y: 40 },
          data: { name: 'log', config: { message: '{{item.firstname}}' } },
        },
      ],
      edges: [
        { id: 'e1', source: 's', target: 'set' },
        { id: 'e2', source: 'set', target: 'loop', sourceHandle: 'stdout', targetHandle: 'in' },
        { id: 'e3', source: 'loop', target: 'log', sourceHandle: 'item', targetHandle: 'in' },
      ],
    }
    const logs: string[] = []
    const fetchCalls: Record<string, unknown>[] = []
    const control = createRunnerControl()
    const result = await runFlowDocument(
      doc,
      {
        invokeIo: async (req) => {
          if (req.kind === 'fetchAllEntities') {
            fetchCalls.push(req.payload)
            return {
              id: req.id ?? '1',
              ok: true,
              result: {
                dataclass: 'Employee',
                entities: [
                  { firstname: 'A', __KEY: '1' },
                  { firstname: 'B', __KEY: '2' },
                  { firstname: 'C', __KEY: '3' },
                ],
                count: 3,
              },
            }
          }
          return { id: req.id ?? '1', ok: true }
        },
        onProgress: () => {},
        onLog: (e) => logs.push(e.message),
        control,
      },
      { runId: 'run-for-created-pages' }
    )
    expect(result.status).toBe('done')
    expect(fetchCalls).toHaveLength(1)
    expect(fetchCalls[0]?.entitySetId).toBe('CREATED-ES')
    expect(logs).toEqual(['A', 'B', 'C'])
  })

  test('for expands entity selection across pages via fetchAllEntities', async () => {
    const doc: FlowDocument = {
      schemaVersion: FLOW_SCHEMA_VERSION,
      id: 't-for-pages',
      name: 'for-pages',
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
            name: 'page1',
            config: {
              path: 'vars.page',
              value: JSON.stringify({
                dataclass: 'CategoryCar',
                entities: [{ Name: 'OnlyFirstPage' }],
                pagination: { page: 1, limit: 1, total: 3, hasNext: true },
                entitySetId: 'ES1',
                filter: '',
              }),
            },
          },
        },
        {
          id: 'loop',
          type: 'for',
          position: { x: 200, y: 40 },
          data: { name: 'for', config: { source: '' } },
        },
        {
          id: 'log',
          type: 'log',
          position: { x: 400, y: 40 },
          data: { name: 'log', config: { message: '{{item.Name}}' } },
        },
      ],
      edges: [
        { id: 'e1', source: 's', target: 'set' },
        { id: 'e2', source: 'set', target: 'loop', sourceHandle: 'stdout', targetHandle: 'in' },
        { id: 'e3', source: 'loop', target: 'log', sourceHandle: 'item', targetHandle: 'in' },
      ],
    }
    const logs: string[] = []
    const fetchCalls: Record<string, unknown>[] = []
    const control = createRunnerControl()
    const result = await runFlowDocument(
      doc,
      {
        invokeIo: async (req) => {
          if (req.kind === 'fetchAllEntities') {
            fetchCalls.push(req.payload)
            return {
              id: req.id ?? '1',
              ok: true,
              result: {
                dataclass: 'CategoryCar',
                entities: [{ Name: 'A' }, { Name: 'B' }, { Name: 'C' }],
                count: 3,
              },
            }
          }
          return { id: req.id ?? '1', ok: true }
        },
        onProgress: () => {},
        onLog: (e) => logs.push(e.message),
        control,
      },
      { runId: 'run-for-pages' }
    )
    expect(result.status).toBe('done')
    expect(fetchCalls).toHaveLength(1)
    expect(fetchCalls[0]?.entitySetId).toBe('ES1')
    expect(fetchCalls[0]?.dataClass).toBe('CategoryCar')
    expect(logs).toEqual(['A', 'B', 'C'])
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

  test('opMap + opTake transform multi-value for emissions', async () => {
    const doc: FlowDocument = {
      schemaVersion: FLOW_SCHEMA_VERSION,
      id: 't-ops',
      name: 'ops',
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
          data: { name: 'for', config: { source: '5' } },
        },
        {
          id: 'map',
          type: 'opMap',
          position: { x: 200, y: 40 },
          data: { name: 'map', config: { expression: 'Number(item) * 10' } },
        },
        {
          id: 'take',
          type: 'opTake',
          position: { x: 400, y: 40 },
          data: { name: 'take', config: { count: 2 } },
        },
        {
          id: 'log',
          type: 'log',
          position: { x: 600, y: 40 },
          data: { name: 'log', config: { message: '' } },
        },
      ],
      edges: [
        { id: 'e1', source: 's', target: 'loop' },
        { id: 'e2', source: 'loop', target: 'map', sourceHandle: 'item', targetHandle: 'in' },
        { id: 'e3', source: 'map', target: 'take', sourceHandle: 'stdout', targetHandle: 'in' },
        { id: 'e4', source: 'take', target: 'log', sourceHandle: 'stdout', targetHandle: 'in' },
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
      { runId: 'run-ops' }
    )
    expect(result.status).toBe('done')
    expect(logs).toEqual(['0', '10'])
  })

  test('opFilter drops values', async () => {
    const doc: FlowDocument = {
      schemaVersion: FLOW_SCHEMA_VERSION,
      id: 't-filter',
      name: 'filter',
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
          data: { name: 'for', config: { source: '4' } },
        },
        {
          id: 'map',
          type: 'opMap',
          position: { x: 160, y: 40 },
          data: { name: 'map', config: { expression: 'Number(item)' } },
        },
        {
          id: 'filt',
          type: 'opFilter',
          position: { x: 320, y: 40 },
          data: { name: 'filter', config: { expression: 'Number(item) % 2 === 0' } },
        },
        {
          id: 'log',
          type: 'log',
          position: { x: 480, y: 40 },
          data: { name: 'log', config: { message: '' } },
        },
      ],
      edges: [
        { id: 'e1', source: 's', target: 'loop' },
        // for waits on map (always emits); filter sits downstream and may drop.
        { id: 'e2', source: 'loop', target: 'map', sourceHandle: 'item', targetHandle: 'in' },
        { id: 'e3', source: 'map', target: 'filt', sourceHandle: 'stdout', targetHandle: 'in' },
        { id: 'e4', source: 'filt', target: 'log', sourceHandle: 'stdout', targetHandle: 'in' },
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
      { runId: 'run-filter' }
    )
    expect(result.status).toBe('done')
    expect(logs).toEqual(['0', '2'])
  })

  test('opCombineLatest emits arrays from multiple inputs', async () => {
    const doc: FlowDocument = {
      schemaVersion: FLOW_SCHEMA_VERSION,
      id: 't-cl',
      name: 'cl',
      updatedAt: new Date().toISOString(),
      nodes: [
        {
          id: 's',
          type: 'manual',
          position: { x: 0, y: 0 },
          data: { name: 'Start', config: {} },
        },
        {
          id: 'a',
          type: 'set',
          position: { x: 0, y: 40 },
          data: { name: 'a', config: { path: 'vars.a', value: '"x"' } },
        },
        {
          id: 'b',
          type: 'set',
          position: { x: 0, y: 80 },
          data: { name: 'b', config: { path: 'vars.b', value: '1' } },
        },
        {
          id: 'cl',
          type: 'opCombineLatest',
          position: { x: 200, y: 60 },
          data: { name: 'cl', config: {} },
        },
        {
          id: 'log',
          type: 'log',
          position: { x: 400, y: 60 },
          data: { name: 'log', config: { message: '' } },
        },
      ],
      edges: [
        { id: 'e1', source: 's', target: 'a' },
        { id: 'e2', source: 's', target: 'b' },
        { id: 'e3', source: 'a', target: 'cl', sourceHandle: 'stdout', targetHandle: 'in' },
        { id: 'e4', source: 'b', target: 'cl', sourceHandle: 'stdout', targetHandle: 'in2' },
        { id: 'e5', source: 'cl', target: 'log', sourceHandle: 'stdout', targetHandle: 'in' },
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
      { runId: 'run-cl' }
    )
    expect(result.status).toBe('done')
    expect(logs.length).toBeGreaterThanOrEqual(1)
    // Log short-labels arrays; structured payload is on the last log's data via host — here we only get messages.
    expect(logs.some((m) => m.startsWith('Array(') || m.startsWith('['))).toBe(true)
  })

  test('opCount counts flattened emissions', async () => {
    const doc: FlowDocument = {
      schemaVersion: FLOW_SCHEMA_VERSION,
      id: 't-count',
      name: 'count',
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
          data: { name: 'set', config: { path: 'vars.arr', value: '[1,2,3]' } },
        },
        {
          id: 'flat',
          type: 'opConcatMap',
          position: { x: 200, y: 40 },
          data: {
            name: 'flat',
            config: { expression: 'Array.isArray(item) ? item : [item]' },
          },
        },
        {
          id: 'cnt',
          type: 'opCount',
          position: { x: 400, y: 40 },
          data: { name: 'count', config: {} },
        },
        {
          id: 'log',
          type: 'log',
          position: { x: 600, y: 40 },
          data: { name: 'log', config: { message: '' } },
        },
      ],
      edges: [
        { id: 'e1', source: 's', target: 'set' },
        { id: 'e2', source: 'set', target: 'flat', sourceHandle: 'stdout', targetHandle: 'in' },
        { id: 'e3', source: 'flat', target: 'cnt', sourceHandle: 'stdout', targetHandle: 'in' },
        { id: 'e4', source: 'cnt', target: 'log', sourceHandle: 'stdout', targetHandle: 'in' },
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
      { runId: 'run-count' }
    )
    expect(result.status).toBe('done')
    expect(logs).toEqual(['3'])
  })

  test('step over pauses at the next node (does not resume to completion)', async () => {
    const doc: FlowDocument = {
      schemaVersion: FLOW_SCHEMA_VERSION,
      id: 't-step',
      name: 'step-over',
      updatedAt: new Date().toISOString(),
      nodes: [
        {
          id: 's',
          type: 'manual',
          position: { x: 0, y: 0 },
          data: { name: 'Start', config: {} },
        },
        {
          id: 'a',
          type: 'log',
          position: { x: 0, y: 40 },
          data: { name: 'A', config: { message: 'a' }, breakpoint: true },
        },
        {
          id: 'b',
          type: 'log',
          position: { x: 0, y: 80 },
          data: { name: 'B', config: { message: 'b' } },
        },
        {
          id: 'c',
          type: 'log',
          position: { x: 0, y: 120 },
          data: { name: 'C', config: { message: 'c' } },
        },
      ],
      edges: [
        { id: 'e1', source: 's', target: 'a' },
        { id: 'e2', source: 'a', target: 'b' },
        { id: 'e3', source: 'b', target: 'c' },
      ],
    }

    type Progress = { status: string; currentNodeId?: string | null; pauseReason?: string }
    const progress: Progress[] = []
    const control = createRunnerControl()

    const runPromise = runFlowDocument(
      doc,
      {
        invokeIo: async (req) =>
          ({ id: req.id ?? '1', ok: true, result: null }) satisfies FlowIoResponse,
        onProgress: (s) => {
          if (s.status == null) return
          progress.push({
            status: s.status,
            currentNodeId: s.currentNodeId,
            pauseReason: s.pauseReason,
          })
        },
        onLog: () => {},
        control,
      },
      { runId: 'run-step' }
    )

    const waitForPause = async (nodeId: string, reason?: string) => {
      for (let i = 0; i < 200; i++) {
        const last = [...progress].reverse().find((p) => p.status === 'paused')
        if (last?.currentNodeId === nodeId && (!reason || last.pauseReason === reason)) {
          return last
        }
        await new Promise((r) => setTimeout(r, 5))
      }
      throw new Error(
        `timed out waiting for pause at ${nodeId}; progress=${JSON.stringify(progress)}`
      )
    }

    await waitForPause('a', 'breakpoint')
    control.stepOnce()
    await waitForPause('b', 'step')
    control.stepOnce()
    await waitForPause('c', 'step')
    control.resume()

    const result = await runPromise
    expect(result.status).toBe('done')
    expect(progress.some((p) => p.status === 'paused' && p.currentNodeId === 'b')).toBe(true)
    expect(progress.some((p) => p.status === 'paused' && p.currentNodeId === 'c')).toBe(true)
  })

  test('step over pauses at operator (run) nodes, not only execute nodes', async () => {
    const doc: FlowDocument = {
      schemaVersion: FLOW_SCHEMA_VERSION,
      id: 't-step-ops',
      name: 'step-over-operators',
      updatedAt: new Date().toISOString(),
      nodes: [
        {
          id: 's',
          type: 'manual',
          position: { x: 0, y: 0 },
          data: { name: 'Start', config: {}, breakpoint: true },
        },
        {
          id: 'seed',
          type: 'evaluate',
          position: { x: 200, y: 0 },
          data: {
            name: 'Seed',
            inputs: [{ name: 'in' }],
            outputs: [{ name: 'stdout' }, { name: 'error' }],
            config: { code: 'async function main() {\n  return 1\n}' },
          },
        },
        {
          id: 'flat',
          type: 'opConcatMap',
          position: { x: 400, y: 0 },
          data: {
            name: 'Flatten',
            inputs: [{ name: 'in' }],
            outputs: [{ name: 'stdout' }, { name: 'error' }],
            config: { expression: 'Array.isArray(item) ? item : [item]' },
          },
        },
        {
          id: 'double',
          type: 'opMap',
          position: { x: 600, y: 0 },
          data: {
            name: 'Double',
            inputs: [{ name: 'in' }],
            outputs: [{ name: 'stdout' }, { name: 'error' }],
            config: { expression: 'Number(item) * 2' },
          },
        },
        {
          id: 'log',
          type: 'log',
          position: { x: 800, y: 0 },
          data: { name: 'Log', config: { message: '{{inputs.in}}' } },
        },
      ],
      edges: [
        { id: 'e0', source: 's', target: 'seed', sourceHandle: 'stdout', targetHandle: 'in' },
        { id: 'e1', source: 'seed', target: 'flat', sourceHandle: 'stdout', targetHandle: 'in' },
        { id: 'e2', source: 'flat', target: 'double', sourceHandle: 'stdout', targetHandle: 'in' },
        { id: 'e3', source: 'double', target: 'log', sourceHandle: 'stdout', targetHandle: 'in' },
      ],
    }

    type Progress = { status: string; currentNodeId?: string | null; pauseReason?: string }
    const progress: Progress[] = []
    const control = createRunnerControl()

    const runPromise = runFlowDocument(
      doc,
      {
        invokeIo: async (req) =>
          ({ id: req.id ?? '1', ok: true, result: null }) satisfies FlowIoResponse,
        onProgress: (s) => {
          if (s.status == null) return
          progress.push({
            status: s.status,
            currentNodeId: s.currentNodeId,
            pauseReason: s.pauseReason,
          })
        },
        onLog: () => {},
        control,
      },
      { runId: 'run-step-ops' }
    )

    const waitForPause = async (nodeId: string, reason?: string) => {
      for (let i = 0; i < 200; i++) {
        const last = [...progress].reverse().find((p) => p.status === 'paused')
        if (last?.currentNodeId === nodeId && (!reason || last.pauseReason === reason)) {
          return last
        }
        await new Promise((r) => setTimeout(r, 5))
      }
      throw new Error(
        `timed out waiting for pause at ${nodeId}; progress=${JSON.stringify(progress)}`
      )
    }

    await waitForPause('s', 'breakpoint')
    control.stepOnce()
    await waitForPause('seed', 'step')
    control.stepOnce()
    await waitForPause('flat', 'step')
    control.stepOnce()
    await waitForPause('double', 'step')
    control.stepOnce()
    await waitForPause('log', 'step')
    control.resume()

    const result = await runPromise
    expect(result.status).toBe('done')
  })

  test('step over at toArray completes the operator instead of hanging', async () => {
    const doc: FlowDocument = {
      schemaVersion: FLOW_SCHEMA_VERSION,
      id: 't-step-toarray',
      name: 'step-toarray',
      updatedAt: new Date().toISOString(),
      nodes: [
        {
          id: 's',
          type: 'manual',
          position: { x: 0, y: 0 },
          data: { name: 'Start', config: {}, breakpoint: true },
        },
        {
          id: 'seed',
          type: 'evaluate',
          position: { x: 200, y: 0 },
          data: {
            name: 'Seed',
            inputs: [{ name: 'in' }],
            outputs: [{ name: 'stdout' }, { name: 'error' }],
            config: { code: 'async function main() {\n  return [1, 2, 3, 4, 5]\n}' },
          },
        },
        {
          id: 'flat',
          type: 'opConcatMap',
          position: { x: 400, y: 0 },
          data: {
            name: 'Flatten',
            inputs: [{ name: 'in' }],
            outputs: [{ name: 'stdout' }, { name: 'error' }],
            config: { expression: 'Array.isArray(item) ? item : [item]' },
          },
        },
        {
          id: 'take3',
          type: 'opTake',
          position: { x: 600, y: 0 },
          data: {
            name: 'Take 3',
            inputs: [{ name: 'in' }],
            outputs: [{ name: 'stdout' }, { name: 'error' }],
            config: { count: 3 },
          },
        },
        {
          id: 'collect',
          type: 'opToArray',
          position: { x: 800, y: 0 },
          data: {
            name: 'To array',
            inputs: [{ name: 'in' }],
            outputs: [{ name: 'stdout' }, { name: 'error' }],
            config: {},
          },
        },
        {
          id: 'log',
          type: 'log',
          position: { x: 1000, y: 0 },
          data: { name: 'Log', config: { message: '{{inputs.in}}' } },
        },
      ],
      edges: [
        { id: 'e0', source: 's', target: 'seed', sourceHandle: 'stdout', targetHandle: 'in' },
        { id: 'e1', source: 'seed', target: 'flat', sourceHandle: 'stdout', targetHandle: 'in' },
        { id: 'e2', source: 'flat', target: 'take3', sourceHandle: 'stdout', targetHandle: 'in' },
        {
          id: 'e3',
          source: 'take3',
          target: 'collect',
          sourceHandle: 'stdout',
          targetHandle: 'in',
        },
        { id: 'e4', source: 'collect', target: 'log', sourceHandle: 'stdout', targetHandle: 'in' },
      ],
    }

    type Progress = { status: string; currentNodeId?: string | null; pauseReason?: string }
    const progress: Progress[] = []
    const control = createRunnerControl()
    const logs: string[] = []

    const runPromise = runFlowDocument(
      doc,
      {
        invokeIo: async (req) =>
          ({ id: req.id ?? '1', ok: true, result: null }) satisfies FlowIoResponse,
        onProgress: (s) => {
          if (s.status == null) return
          progress.push({
            status: s.status,
            currentNodeId: s.currentNodeId,
            pauseReason: s.pauseReason,
          })
        },
        onLog: (e) => logs.push(e.message),
        control,
      },
      { runId: 'run-step-toarray' }
    )

    const waitForPause = async (nodeId: string) => {
      for (let i = 0; i < 200; i++) {
        const last = [...progress].reverse().find((p) => p.status === 'paused')
        if (last?.currentNodeId === nodeId) return last
        await new Promise((r) => setTimeout(r, 5))
      }
      throw new Error(
        `timed out waiting for pause at ${nodeId}; progress=${JSON.stringify(progress)}`
      )
    }

    await waitForPause('s')
    control.stepOnce()
    await waitForPause('seed')
    control.stepOnce()
    await waitForPause('flat')
    control.stepOnce()
    await waitForPause('take3')
    control.stepOnce()
    await waitForPause('collect')
    control.stepOnce()
    await waitForPause('log')
    control.resume()

    const result = await runPromise
    expect(result.status).toBe('done')
    expect(logs.some((m) => m.includes('1') && m.includes('2') && m.includes('3'))).toBe(true)
  })

  test('inject source emits payload without wiring from start', async () => {
    const doc: FlowDocument = {
      schemaVersion: FLOW_SCHEMA_VERSION,
      id: 't-inject',
      name: 'inject',
      updatedAt: new Date().toISOString(),
      nodes: [
        {
          id: 's',
          type: 'manual',
          position: { x: 0, y: 0 },
          data: { name: 'Start', config: {} },
        },
        {
          id: 'inj',
          type: 'inject',
          position: { x: 0, y: 40 },
          data: {
            name: 'Inject',
            inputs: [],
            outputs: [{ name: 'stdout' }, { name: 'error' }],
            config: { payloadType: 'string', payload: 'ping' },
          },
        },
        {
          id: 'log',
          type: 'log',
          position: { x: 0, y: 80 },
          data: { name: 'Log', config: { message: '{{inputs.in}}' } },
        },
      ],
      edges: [{ id: 'e1', source: 'inj', target: 'log' }],
    }
    const logs: string[] = []
    const result = await runFlowDocument(
      doc,
      {
        invokeIo: async (req) => ({ id: req.id ?? '1', ok: true }),
        onProgress: () => {},
        onLog: (e) => logs.push(e.message),
        control: createRunnerControl(),
      },
      { runId: 'run-inject' }
    )
    expect(result.status).toBe('done')
    expect(logs).toContain('ping')
  })

  test('interval emits a bounded series of ticks', async () => {
    const doc: FlowDocument = {
      schemaVersion: FLOW_SCHEMA_VERSION,
      id: 't-interval',
      name: 'interval',
      updatedAt: new Date().toISOString(),
      nodes: [
        {
          id: 's',
          type: 'manual',
          position: { x: 0, y: 0 },
          data: { name: 'Start', config: {} },
        },
        {
          id: 'iv',
          type: 'interval',
          position: { x: 0, y: 40 },
          data: {
            name: 'Interval',
            inputs: [],
            outputs: [{ name: 'stdout' }, { name: 'error' }],
            config: { ms: 8, count: 3, immediate: true },
          },
        },
        {
          id: 'log',
          type: 'log',
          position: { x: 0, y: 80 },
          data: { name: 'Log', config: { message: '{{inputs.in}}' } },
        },
      ],
      edges: [{ id: 'e1', source: 'iv', target: 'log' }],
    }
    const logs: { message: string; data?: unknown }[] = []
    const result = await runFlowDocument(
      doc,
      {
        invokeIo: async (req) => ({ id: req.id ?? '1', ok: true }),
        onProgress: () => {},
        onLog: (e) => {
          if (e.nodeId === 'log') logs.push({ message: e.message, data: e.data })
        },
        control: createRunnerControl(),
      },
      { runId: 'run-interval' }
    )
    expect(result.status).toBe('done')
    expect(logs).toHaveLength(3)
    for (const [i, entry] of logs.entries()) {
      expect(entry.data).toMatchObject({ counter: i })
      expect(typeof (entry.data as { timestamp: number }).timestamp).toBe('number')
    }
  })
})
