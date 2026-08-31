import { describe, expect, test } from 'bun:test'
import {
  formatOutputLineForCopy,
  formatOutputLineSize,
  formatOutputLinesForCopy,
  measureOutputLineBytes,
} from './output-format'

describe('formatOutputLineForCopy', () => {
  test('formats timestamp and text', () => {
    const text = formatOutputLineForCopy({
      text: 'hello',
      timestamp: Date.UTC(2026, 0, 1, 12, 34, 56, 789),
    })
    expect(text).toBe('12:34:56.789 hello')
  })

  test('includes channel when requested', () => {
    const text = formatOutputLineForCopy(
      {
        text: 'blame',
        timestamp: Date.UTC(2026, 0, 1, 0, 0, 0, 0),
        channelName: 'Git',
      },
      { includeChannel: true }
    )
    expect(text).toBe('00:00:00.000 [Git] blame')
  })

  test('appends JSON payload', () => {
    const text = formatOutputLineForCopy({
      text: 'rpc',
      timestamp: Date.UTC(2026, 0, 1, 0, 0, 0, 0),
      payload: { id: 1 },
    })
    expect(text).toBe('00:00:00.000 rpc\n{\n  "id": 1\n}')
  })
})

describe('formatOutputLinesForCopy', () => {
  test('joins lines with newlines', () => {
    const text = formatOutputLinesForCopy([
      { text: 'a', timestamp: Date.UTC(2026, 0, 1, 0, 0, 0, 0) },
      { text: 'b', timestamp: Date.UTC(2026, 0, 1, 0, 0, 1, 0) },
    ])
    expect(text).toBe('00:00:00.000 a\n00:00:01.000 b')
  })
})

describe('measureOutputLineBytes / formatOutputLineSize', () => {
  test('measures UTF-8 text bytes', () => {
    expect(measureOutputLineBytes({ text: 'abc' })).toBe(3)
    expect(formatOutputLineSize({ text: 'abc' })).toBe('3 B')
  })

  test('includes JSON payload bytes', () => {
    const line = { text: 'rpc', payload: { id: 1 } }
    const expected =
      new TextEncoder().encode('rpc').byteLength +
      new TextEncoder().encode(JSON.stringify({ id: 1 })).byteLength
    expect(measureOutputLineBytes(line)).toBe(expected)
    expect(formatOutputLineSize(line)).toBe(`${expected} B`)
  })
})
