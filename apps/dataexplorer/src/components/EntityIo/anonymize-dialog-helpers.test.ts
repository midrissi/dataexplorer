import { describe, expect, it } from 'bun:test'
import {
  anonymizeCountParts,
  anonymizePreviewTop,
  isAnonymizeAbortError,
  mergeReadyLists,
  parseAnonymizeLimit,
  previewModeForFormat,
  resolveAnonymizeLimit,
} from './anonymize-dialog-helpers'

describe('mergeReadyLists', () => {
  it('returns the previous object when every next list is the same reference', () => {
    const values = ['a', 'b']
    const prev = { status: values }
    expect(mergeReadyLists(prev, { status: values })).toBe(prev)
  })

  it('merges when any list identity changed', () => {
    const prev = { status: ['a'] }
    const next = { status: ['a', 'b'] }
    expect(mergeReadyLists(prev, next)).toEqual({ status: ['a', 'b'] })
    expect(mergeReadyLists(prev, next)).not.toBe(prev)
  })

  it('returns prev when next is empty', () => {
    const prev = { status: ['a'] }
    expect(mergeReadyLists(prev, {})).toBe(prev)
  })
})

describe('parseAnonymizeLimit', () => {
  it('parses positive integers and ignores invalid values', () => {
    expect(parseAnonymizeLimit('10')).toBe(10)
    expect(parseAnonymizeLimit(' 3 ')).toBe(3)
    expect(parseAnonymizeLimit('')).toBeUndefined()
    expect(parseAnonymizeLimit('0')).toBeUndefined()
    expect(parseAnonymizeLimit('-2')).toBeUndefined()
    expect(parseAnonymizeLimit('1.5')).toBeUndefined()
    expect(parseAnonymizeLimit('nope')).toBeUndefined()
  })
})

describe('resolveAnonymizeLimit', () => {
  it('defaults to the entity-set count and clamps user input', () => {
    expect(resolveAnonymizeLimit('', 142)).toBe(142)
    expect(resolveAnonymizeLimit('10', 142)).toBe(10)
    expect(resolveAnonymizeLimit('999', 142)).toBe(142)
    expect(resolveAnonymizeLimit('', null)).toBeUndefined()
    expect(resolveAnonymizeLimit('8', null)).toBe(8)
  })
})

describe('anonymizeCountParts', () => {
  it('returns limit, entity-set, and dataclass counts', () => {
    expect(anonymizeCountParts('', 142, 900)).toEqual({
      limit: 142,
      entitySet: 142,
      dataclass: 900,
    })
    expect(anonymizeCountParts('10', 142, 900)).toEqual({
      limit: 10,
      entitySet: 142,
      dataclass: 900,
    })
    expect(anonymizeCountParts('999', 142, 900)).toEqual({
      limit: 142,
      entitySet: 142,
      dataclass: 900,
    })
    expect(anonymizeCountParts('', null, null)).toBeNull()
    expect(anonymizeCountParts('5', null, 20)).toEqual({
      limit: 5,
      entitySet: null,
      dataclass: 20,
    })
  })
})

describe('anonymizePreviewTop', () => {
  it('caps the preview sample at 5 or the resolved limit', () => {
    expect(anonymizePreviewTop(undefined)).toBe(5)
    expect(anonymizePreviewTop(142)).toBe(5)
    expect(anonymizePreviewTop(2)).toBe(2)
  })
})

describe('isAnonymizeAbortError', () => {
  it('detects AbortError from DOMException and Error', () => {
    expect(isAnonymizeAbortError(new DOMException('cancelled', 'AbortError'))).toBe(true)
    expect(isAnonymizeAbortError(new Error('AbortError'))).toBe(false)
    const err = new Error('cancelled')
    err.name = 'AbortError'
    expect(isAnonymizeAbortError(err)).toBe(true)
    expect(isAnonymizeAbortError(new Error('boom'))).toBe(false)
    expect(isAnonymizeAbortError('AbortError')).toBe(false)
  })
})

describe('previewModeForFormat', () => {
  it('maps export formats to highlighter modes', () => {
    expect(previewModeForFormat('json')).toBe('json')
    expect(previewModeForFormat('json-rest')).toBe('json')
    expect(previewModeForFormat('csv')).toBe('csv')
    expect(previewModeForFormat('tsv')).toBe('csv')
    expect(previewModeForFormat('html')).toBe('html')
    expect(previewModeForFormat('markdown')).toBe('markdown')
    expect(previewModeForFormat('xml')).toBe('code')
    expect(previewModeForFormat('sql')).toBe('code')
  })
})
