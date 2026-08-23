import { describe, expect, test } from 'bun:test'
import {
  clipboardTextForConsoleEntry,
  clipboardTextForFormatted,
  clipboardTextForOutputCell,
} from './clipboard-text'
import type { FormattedTerminalResult } from './result-format'

describe('clipboardTextForFormatted', () => {
  test('copies timing as plain multiline text', () => {
    const formatted: FormattedTerminalResult = {
      kind: 'timing',
      label: 'Timeline · 1.50s',
      title: 'Timeline',
      totalMs: 1500,
      totalLabel: '1.50s',
      rows: [],
      text: '⏱ Timeline · 1.50s total · 1 block\n  ✓ Start     1ms',
      value: {},
    }
    expect(clipboardTextForFormatted(formatted, '[timing_1]')).toBe(
      '[timing_1]\n⏱ Timeline · 1.50s total · 1 block\n  ✓ Start     1ms'
    )
  })

  test('copies other values as JSON', () => {
    const formatted: FormattedTerminalResult = {
      kind: 'other',
      label: 'Object',
      value: { a: 1 },
    }
    expect(clipboardTextForFormatted(formatted)).toContain('"a": 1')
  })
})

describe('clipboardTextForOutputCell', () => {
  test('copies body without timestamp by default', () => {
    const text = clipboardTextForOutputCell({
      timestamp: Date.parse('2026-08-21T22:08:24.435Z'),
      kind: 'log',
      formatted: {
        kind: 'other',
        label: 'hi',
        value: 'hello',
      },
    })
    expect(text).toBe('hello')
  })

  test('includes timestamp when requested', () => {
    const text = clipboardTextForOutputCell(
      {
        timestamp: Date.parse('2026-08-21T22:08:24.435Z'),
        kind: 'log',
        formatted: {
          kind: 'other',
          label: 'hi',
          value: 'hello',
        },
      },
      { includeTimestamp: true }
    )
    expect(text).toMatch(/^\d{2}:\d{2}:\d{2}\.\d{3} hello$/)
  })
})

describe('clipboardTextForConsoleEntry', () => {
  test('joins message and args', () => {
    const text = clipboardTextForConsoleEntry({
      timestamp: Date.parse('2026-08-21T22:08:24.435Z'),
      message: 'done',
      args: [{ ok: true }],
    })
    expect(text).not.toMatch(/^\d{2}:\d{2}:\d{2}/)
    expect(text).toContain('done')
    expect(text).toContain('"ok": true')
  })
})
