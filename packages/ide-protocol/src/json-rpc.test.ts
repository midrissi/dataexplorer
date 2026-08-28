import { describe, expect, test } from 'bun:test'
import { type JsonRpcMessage, JsonRpcTransport, type TransportAdapter } from './json-rpc'

describe('JsonRpcTransport', () => {
  test('resolves request responses', async () => {
    const messages: JsonRpcMessage[] = []
    let handler: (message: JsonRpcMessage) => void = () => {}
    const transport: TransportAdapter = {
      send: async (message) => {
        messages.push(message)
        if (message.method === 'ping' && message.id !== undefined) {
          handler({
            jsonrpc: '2.0',
            id: message.id,
            result: 'pong',
          })
        }
      },
      onMessage: (handlerFn) => {
        handler = handlerFn
        return () => {}
      },
    }
    const rpc = new JsonRpcTransport(transport)
    const result = await rpc.request('ping')
    expect(result).toBe('pong')
  })
})
