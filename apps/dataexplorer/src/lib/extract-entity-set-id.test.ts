import { describe, expect, it } from 'bun:test'
import { extractEntitySetId, resolveOrbitEntitySetId } from './extract-entity-set-id'

describe('extractEntitySetId', () => {
  it('accepts a bare id', () => {
    expect(extractEntitySetId('ABC')).toBe('ABC')
  })

  it('extracts the id from a REST entity-set URI', () => {
    expect(extractEntitySetId('/rest/City/$entityset/ABC?x=1')).toBe('ABC')
    expect(extractEntitySetId('/rest/Reservation/$entityset/591C3B')).toBe('591C3B')
  })

  it('returns undefined for empty values', () => {
    expect(extractEntitySetId('')).toBeUndefined()
    expect(extractEntitySetId('   ')).toBeUndefined()
    expect(extractEntitySetId(null)).toBeUndefined()
  })

})

describe('resolveOrbitEntitySetId', () => {
  it('extracts a usable entity set id from a REST URI', () => {
    expect(resolveOrbitEntitySetId('/rest/CUST_SPEAKER/$entityset/591C3B')).toBe('591C3B')
    expect(resolveOrbitEntitySetId('591C3B')).toBe('591C3B')
  })

  it('rejects a /rest relation path so it is not opened as a set named rest', () => {
    expect(resolveOrbitEntitySetId('/rest/CUST_SPEAKER(1)/cust_speakers')).toBeNull()
  })
})
