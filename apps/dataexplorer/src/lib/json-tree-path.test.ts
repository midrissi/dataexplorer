import { describe, expect, it } from 'bun:test'
import {
  formatJsonTreeJsPath,
  formatJsonTreeXPath,
  type JsonTreePathSegment,
  jsonTreeChildSegment,
  jsonTreePathFromRootLabel,
} from './json-tree-path'

const sample: JsonTreePathSegment[] = [
  { kind: 'key', name: 'addr_hq' },
  { kind: 'key', name: 'stdout' },
  { kind: 'key', name: 'entities' },
  { kind: 'index', index: 0 },
  { kind: 'key', name: 'dataclass' },
]

describe('json tree paths', () => {
  it('formats JS paths with identifiers and array indexes', () => {
    expect(formatJsonTreeJsPath(sample)).toBe('addr_hq.stdout.entities[0].dataclass')
  })

  it('formats XPath-style paths with slash keys and [index]', () => {
    expect(formatJsonTreeXPath(sample)).toBe('/addr_hq/stdout/entities[0]/dataclass')
  })

  it('quotes non-identifier JS keys', () => {
    expect(
      formatJsonTreeJsPath([
        { kind: 'key', name: 'foo-bar' },
        { kind: 'key', name: 'baz' },
      ])
    ).toBe('["foo-bar"].baz')
  })

  it('marks array children as indexes', () => {
    expect(jsonTreeChildSegment(['a'], '0')).toEqual({ kind: 'index', index: 0 })
    expect(jsonTreeChildSegment({ 0: 'a' }, '0')).toEqual({ kind: 'key', name: '0' })
  })

  it('starts from an optional root label', () => {
    expect(jsonTreePathFromRootLabel('$this')).toEqual([{ kind: 'key', name: '$this' }])
    expect(formatJsonTreeJsPath(jsonTreePathFromRootLabel('$this'))).toBe('$this')
    expect(jsonTreePathFromRootLabel(undefined)).toEqual([])
  })
})
