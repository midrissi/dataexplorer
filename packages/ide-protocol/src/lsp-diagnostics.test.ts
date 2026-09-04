import { describe, expect, test } from 'bun:test'
import { createUri } from '@4d/ide-extension-api'
import { type JsonRpcMessage, JsonRpcTransport, type TransportAdapter } from './json-rpc'
import { LspClient } from './lsp-client'
import { mapPullDiagnosticReport, mapSeverity } from './lsp-diagnostics'

describe('mapPullDiagnosticReport', () => {
  test('maps full report items with severity', () => {
    const mapped = mapPullDiagnosticReport({
      kind: 'full',
      items: [
        {
          message: 'Expected ;',
          severity: 1,
          range: {
            start: { line: 10, character: 0 },
            end: { line: 10, character: 1 },
          },
          source: '4D',
        },
        {
          message: 'Unused',
          severity: 2,
          range: {
            start: { line: 1, character: 0 },
            end: { line: 1, character: 3 },
          },
        },
      ],
    })
    expect(mapped).toEqual([
      {
        message: 'Expected ;',
        severity: 'error',
        range: {
          start: { line: 10, character: 0 },
          end: { line: 10, character: 1 },
        },
        source: '4D',
        code: undefined,
      },
      {
        message: 'Unused',
        severity: 'warning',
        range: {
          start: { line: 1, character: 0 },
          end: { line: 1, character: 3 },
        },
        source: undefined,
        code: undefined,
      },
    ])
  })

  test('returns null for unchanged', () => {
    expect(mapPullDiagnosticReport({ kind: 'unchanged', resultId: '1' })).toBeNull()
  })

  test('maps bare diagnostic arrays', () => {
    const mapped = mapPullDiagnosticReport([
      {
        message: 'x',
        severity: 3,
        range: {
          start: { line: 0, character: 0 },
          end: { line: 0, character: 1 },
        },
      },
    ])
    expect(mapped?.[0]?.severity).toBe('info')
  })

  test('mapSeverity defaults to error', () => {
    expect(mapSeverity(undefined)).toBe('error')
    expect(mapSeverity(4)).toBe('hint')
  })
})

describe('LspClient pull diagnostics', () => {
  test('after didOpen, textDocument/diagnostic populates getDiagnostics', async () => {
    const messages: JsonRpcMessage[] = []
    const handlers = new Set<(message: JsonRpcMessage) => void>()
    const deliver = (message: JsonRpcMessage) => {
      for (const handler of handlers) handler(message)
    }
    const transport: TransportAdapter = {
      send: async (message) => {
        messages.push(message)
        if (message.method === 'initialize' && message.id !== undefined) {
          deliver({
            jsonrpc: '2.0',
            id: message.id,
            result: {
              capabilities: {
                diagnosticProvider: {
                  interFileDependencies: true,
                  workspaceDiagnostics: true,
                },
              },
            },
          })
          return
        }
        if (message.method === 'initialized') return
        if (message.method === 'textDocument/didOpen') return
        if (message.method === 'textDocument/diagnostic' && message.id !== undefined) {
          deliver({
            jsonrpc: '2.0',
            id: message.id,
            result: {
              kind: 'full',
              items: [
                {
                  message: 'Syntax error',
                  severity: 1,
                  range: {
                    start: { line: 4, character: 0 },
                    end: { line: 4, character: 8 },
                  },
                },
              ],
            },
          })
        }
      },
      onMessage: (handler) => {
        handlers.add(handler)
        return () => {
          handlers.delete(handler)
        }
      },
    }

    const received: Array<{ uri: string; count: number }> = []
    const client = new LspClient({
      transport,
      rootUri: 'file:///proj',
      onDiagnostics: (uri, diagnostics) => {
        received.push({ uri, count: diagnostics.length })
      },
    })

    await client.initialize({ projectFilePath: '/proj/Project/foo.4DProject' })
    const uri = createUri('/proj/Project/Sources/Methods/Foo.4dm')
    await client.didOpen(uri, '4d', 'C_TEXT($1)\n', 1)

    const diagnostics = client.getDiagnostics(uri)
    expect(diagnostics).toHaveLength(1)
    expect(diagnostics[0]?.message).toBe('Syntax error')
    expect(diagnostics[0]?.severity).toBe('error')
    expect(received.some((r) => r.count === 1)).toBe(true)
    expect(messages.some((m) => m.method === 'textDocument/diagnostic')).toBe(true)
  })
})

describe('JsonRpcTransport onRequest', () => {
  test('answers server requests', async () => {
    let onMessage: (message: JsonRpcMessage) => void = () => {}
    const sent: JsonRpcMessage[] = []
    const transport: TransportAdapter = {
      send: async (message) => {
        sent.push(message)
      },
      onMessage: (handler) => {
        onMessage = handler
        return () => {}
      },
    }
    const rpc = new JsonRpcTransport(transport)
    rpc.onRequest('workspace/diagnostic/refresh', async () => null)

    onMessage({
      jsonrpc: '2.0',
      id: 42,
      method: 'workspace/diagnostic/refresh',
      params: null,
    })

    await new Promise((r) => setTimeout(r, 0))
    expect(sent).toEqual([{ jsonrpc: '2.0', id: 42, result: null }])
  })
})
