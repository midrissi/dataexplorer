import { describe, expect, it } from 'bun:test'
import {
  associationLinesFromPairs,
  commitStringPairDraft,
  compactStringPairs,
  formatAssociationLine,
  pairsFromAssociationLines,
  parseAssociationLine,
  removeStringPair,
  updateStringPair,
} from './string-pair-list-editor-utils'

describe('parseAssociationLine', () => {
  it('splits on the first equals', () => {
    expect(parseAssociationLine('*.4DProject=json')).toEqual({
      key: '*.4DProject',
      value: 'json',
    })
    expect(parseAssociationLine('a=b=c')).toEqual({ key: 'a', value: 'b=c' })
  })

  it('trims key and value', () => {
    expect(parseAssociationLine('  *.md = markdown  ')).toEqual({
      key: '*.md',
      value: 'markdown',
    })
  })

  it('returns key-only when equals is missing', () => {
    expect(parseAssociationLine('*.alone')).toEqual({ key: '*.alone', value: '' })
  })

  it('returns null for blank input', () => {
    expect(parseAssociationLine('')).toBeNull()
    expect(parseAssociationLine('   ')).toBeNull()
  })
})

describe('formatAssociationLine', () => {
  it('formats complete pairs', () => {
    expect(formatAssociationLine({ key: '*.4DProject', value: 'json' })).toBe('*.4DProject=json')
  })

  it('returns empty for incomplete pairs', () => {
    expect(formatAssociationLine({ key: '*.4DProject', value: '' })).toBe('')
    expect(formatAssociationLine({ key: '', value: 'json' })).toBe('')
    expect(formatAssociationLine({ key: '  ', value: '  ' })).toBe('')
  })
})

describe('pairsFromAssociationLines / associationLinesFromPairs', () => {
  it('round-trips complete lines', () => {
    const lines = ['*.4DProject=json', 'Sources/**/*.4dm=4d']
    const pairs = pairsFromAssociationLines(lines)
    expect(pairs).toEqual([
      { key: '*.4DProject', value: 'json' },
      { key: 'Sources/**/*.4dm', value: '4d' },
    ])
    expect(associationLinesFromPairs(pairs)).toEqual(lines)
  })

  it('skips incomplete pairs on serialize', () => {
    expect(
      associationLinesFromPairs([
        { key: '*.4DProject', value: 'json' },
        { key: '*.md', value: '' },
        { key: '', value: 'plaintext' },
        { key: '  ', value: '  ' },
      ])
    ).toEqual(['*.4DProject=json'])
  })
})

describe('updateStringPair', () => {
  it('patches a single pair', () => {
    expect(updateStringPair([{ key: 'a', value: '1' }], 0, { value: '2' })).toEqual([
      { key: 'a', value: '2' },
    ])
  })

  it('returns a copy when index is out of range', () => {
    const pairs = [{ key: 'a', value: '1' }]
    expect(updateStringPair(pairs, -1, { key: 'x' })).toEqual(pairs)
    expect(updateStringPair(pairs, 2, { key: 'x' })).toEqual(pairs)
  })
})

describe('removeStringPair', () => {
  it('removes by index', () => {
    expect(
      removeStringPair(
        [
          { key: 'a', value: '1' },
          { key: 'b', value: '2' },
        ],
        0
      )
    ).toEqual([{ key: 'b', value: '2' }])
  })
})

describe('compactStringPairs', () => {
  it('drops rows where both sides are blank', () => {
    expect(
      compactStringPairs([
        { key: 'a', value: '' },
        { key: '', value: '' },
        { key: '', value: 'b' },
        { key: '  ', value: '  ' },
      ])
    ).toEqual([
      { key: 'a', value: '' },
      { key: '', value: 'b' },
    ])
  })
})

describe('commitStringPairDraft', () => {
  it('appends when both sides are non-empty', () => {
    expect(commitStringPairDraft([], { key: '  *.md  ', value: '  markdown  ' })).toEqual([
      { key: '*.md', value: 'markdown' },
    ])
  })

  it('returns null for incomplete draft', () => {
    expect(commitStringPairDraft([], { key: '*.md', value: '' })).toBeNull()
    expect(commitStringPairDraft([], { key: '', value: 'json' })).toBeNull()
  })
})
