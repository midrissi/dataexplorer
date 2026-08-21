import { describe, expect, it } from 'bun:test'
import { parseSetEditorRaw, serializeSetConfig } from './set-editor'

describe('serializeSetConfig', () => {
  it('returns editorText as-is so user formatting is kept', () => {
    const compact = '[{"key":"test","value":"value"}]'
    expect(
      serializeSetConfig({ editorText: compact, assignments: [{ key: 'test', value: 'value' }] })
    ).toBe(compact)
  })

  it('pretty-prints assignments when editorText is unset', () => {
    expect(serializeSetConfig({ assignments: [{ key: 'test', value: 'value' }] })).toBe(
      JSON.stringify([{ key: 'test', value: 'value' }], null, 2)
    )
  })

  it('returns string values as-is so templates stay editable', () => {
    expect(serializeSetConfig({ value: '{{vars.x}}' })).toBe('{{vars.x}}')
  })

  it('pretty-prints non-string values', () => {
    expect(serializeSetConfig({ value: { a: 1 } })).toBe('{\n  "a": 1\n}')
  })
})

describe('parseSetEditorRaw', () => {
  it('stores arrays as assignments without rewriting the draft', () => {
    const compact = '[{"key":"test","value":"value"}]'
    const result = parseSetEditorRaw(compact)
    expect(result.patch).toEqual({
      assignments: [{ key: 'test', value: 'value' }],
      value: undefined,
      editorText: compact,
    })
    expect(result.published).toBe(compact)
    expect(serializeSetConfig(result.patch)).toBe(compact)
  })

  it('keeps extra newlines instead of pretty-printing', () => {
    const raw = '[\n\n  {"key": "a", "value": "1"}\n]\n'
    const result = parseSetEditorRaw(raw)
    expect(result.published).toBe(raw)
    expect(result.patch.editorText).toBe(raw)
    expect(serializeSetConfig(result.patch)).toBe(raw)
  })

  it('keeps invalid JSON as editor text so typing can continue', () => {
    expect(parseSetEditorRaw('[{"key":')).toEqual({
      published: '[{"key":',
      patch: { editorText: '[{"key":' },
    })
  })

  it('round-trips JSON string primitives without stripping quotes', () => {
    const raw = '"hello"'
    const result = parseSetEditorRaw(raw)
    expect(result.patch).toEqual({ value: raw, assignments: undefined, editorText: raw })
    expect(serializeSetConfig(result.patch)).toBe(raw)
  })

  it('stores objects on value without pretty-printing the source', () => {
    const raw = '{"a":1}'
    const result = parseSetEditorRaw(raw)
    expect(result.patch).toEqual({ value: { a: 1 }, assignments: undefined, editorText: raw })
    expect(result.published).toBe(raw)
  })
})
