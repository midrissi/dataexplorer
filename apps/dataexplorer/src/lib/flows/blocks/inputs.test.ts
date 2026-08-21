import { describe, expect, test } from 'bun:test'
import type { FlowNode } from '../types'
import {
  formatTimestamp,
  injectBlock,
  intervalTick,
  resolveInjectPayload,
  timestampBlock,
} from './inputs'
import type { FlowBlockExecCtx } from './types'

function node(type: string, config: Record<string, unknown>): FlowNode {
  return {
    id: `${type}1`,
    type,
    position: { x: 0, y: 0 },
    data: {
      name: type,
      inputs: [],
      outputs: [{ name: 'stdout' }, { name: 'error' }],
      config,
    },
  }
}

function execCtx(resolveStr: (s: string) => string = (s) => s): FlowBlockExecCtx {
  return {
    resolveStr,
    evaluateBindings: () => ({}),
    host: {
      invokeIo: async () => ({ id: '1', ok: true, result: null }),
      control: {
        waitIfPaused: async () => 'continue' as const,
        isStopRequested: () => false,
        shouldPauseAtBreakpoint: () => false,
        areBreakpointsActive: () => true,
        requestPause: () => {},
      },
    },
    vars: {},
    nodeOutputs: {},
    currentItem: undefined,
    currentIndex: 0,
    ports: { input: [], inputs: {} },
    log: () => {},
  }
}

describe('input blocks', () => {
  test('inject resolves payload types', () => {
    const id = (s: string) => s
    expect(resolveInjectPayload({ payloadType: 'string', payload: 'hi' }, id)).toBe('hi')
    expect(resolveInjectPayload({ payloadType: 'number', payload: '42' }, id)).toBe(42)
    expect(resolveInjectPayload({ payloadType: 'boolean', payload: 'true' }, id)).toBe(true)
    expect(resolveInjectPayload({ payloadType: 'boolean', payload: '' }, id)).toBe(true)
    expect(resolveInjectPayload({ payloadType: 'boolean', payload: 'false' }, id)).toBe(false)
    expect(resolveInjectPayload({ payloadType: 'json', payload: '{"a":1}' }, id)).toEqual({ a: 1 })
    expect(resolveInjectPayload({ payloadType: 'date', payload: '2026-08-21' }, id)).toBe(
      '2026-08-21'
    )
    const ts = resolveInjectPayload({ payloadType: 'timestamp' }, id)
    expect(typeof ts).toBe('number')
    expect(ts as number).toBeGreaterThan(1_700_000_000_000)
  })

  test('inject execute wraps stdout', async () => {
    const result = await injectBlock.execute?.(
      node('inject', { payloadType: 'string', payload: 'hello {{x}}' }),
      execCtx((s) => s.replace('{{x}}', 'world'))
    )
    expect(result?.kind).toBe('output')
    if (result?.kind === 'output') {
      expect(result.result.stdout).toBe('hello world')
    }
  })

  test('intervalTick includes counter and unix-ms timestamp', () => {
    const at = 1_777_000_000_000
    expect(intervalTick(0, at)).toEqual({ counter: 0, timestamp: at })
    expect(intervalTick(3, at)).toEqual({ counter: 3, timestamp: at })
  })

  test('timestamp formats', () => {
    const at = Date.UTC(2026, 7, 21, 12, 0, 0)
    expect(formatTimestamp('epoch', at)).toBe(at)
    expect(formatTimestamp('unix', at)).toBe(Math.floor(at / 1000))
    expect(formatTimestamp('iso', at)).toBe('2026-08-21T12:00:00.000Z')
  })

  test('timestamp execute emits epoch ms', async () => {
    const before = Date.now()
    const result = await timestampBlock.execute?.(node('timestamp', { format: 'epoch' }), execCtx())
    const after = Date.now()
    expect(result?.kind).toBe('output')
    if (result?.kind === 'output') {
      const value = result.result.stdout
      expect(typeof value).toBe('number')
      expect(value as number).toBeGreaterThanOrEqual(before)
      expect(value as number).toBeLessThanOrEqual(after)
    }
  })
})
