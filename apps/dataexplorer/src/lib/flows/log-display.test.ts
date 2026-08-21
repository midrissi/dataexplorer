import { describe, expect, test } from 'bun:test'
import { extractEmbeddedJson, resolveFlowLogDisplay, tryParseJson } from './log-display'

describe('tryParseJson', () => {
  test('parses objects and arrays', () => {
    expect(tryParseJson('{"a":1}')).toEqual({ a: 1 })
    expect(tryParseJson('[1,2]')).toEqual([1, 2])
  })

  test('rejects plain text', () => {
    expect(tryParseJson('hello')).toBeUndefined()
  })
})

describe('extractEmbeddedJson', () => {
  test('splits label and object', () => {
    const result = extractEmbeddedJson('Info status: {"status":200,"ok":true}')
    expect(result?.prefix).toBe('Info status:')
    expect(result?.value).toEqual({ status: 200, ok: true })
  })

  test('handles node-prefixed messages', () => {
    const result = extractEmbeddedJson('[log] Info status: {"cacheSize":1}')
    expect(result?.prefix).toBe('[log] Info status:')
    expect(result?.value).toEqual({ cacheSize: 1 })
  })
})

describe('resolveFlowLogDisplay', () => {
  test('prefers structured data', () => {
    const display = resolveFlowLogDisplay({
      message: 'Info status: {"status":200}',
      data: { status: 200, body: { x: 1 } },
    })
    expect(display.prefix).toBe('Info status:')
    expect(display.value).toEqual({ status: 200, body: { x: 1 } })
  })

  test('keeps timing payloads without dumping the text table into the prefix', () => {
    const display = resolveFlowLogDisplay({
      message: 'Timeline · 1.50s\n  Start  5ms',
      data: {
        __kind: 'flowTiming',
        title: 'Timeline',
        totalMs: 1500,
        totalLabel: '1.50s',
        rows: [],
        text: 'Timeline · 1.50s',
      },
    })
    expect(display.prefix).toBe('')
    expect(display.value).toMatchObject({ __kind: 'flowTiming', title: 'Timeline' })
  })

  test('recovers json from message alone', () => {
    const display = resolveFlowLogDisplay({
      message: 'Info status: {"status":204}',
    })
    expect(display.prefix).toBe('Info status:')
    expect(display.value).toEqual({ status: 204 })
  })
})
