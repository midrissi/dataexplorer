import { describe, expect, test } from 'bun:test'
import { JsonRpcTransport } from './json-rpc'

describe('JsonRpcTransport', () => {
  test('resolves request responses', async () => {
    const messages: unknown[] = []
    const transport = {
      send: async (message: { jsonrpc: '2.0'; id?: number; method?: string }) => {
        messages.push(message)
        if (message.method === 'ping' && message.id !== undefined) {
          handler({
            jsonrpc: '2.0',
            id: message.id,
            result: 'pong',
          })
        }
      },
      onMessage: (handlerFn: (message: unknown) => void) => {
        handler = handlerFn
        return () => {}
      },
    }
    let handler: (message: unknown) => void = () => {}
    const rpc = new JsonRpcTransport(transport)
    const result = await rpc.request('ping')
    expect(result).toBe('pong')
  })
})
