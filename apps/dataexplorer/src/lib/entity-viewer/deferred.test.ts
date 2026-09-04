import { describe, expect, it } from 'bun:test'
import {
  getDeferredBlobUrl,
  getDeferredRelation,
  isDeferredBlobUri,
  parseRestEntityRef,
  shouldTreatDeferredRelationAsNull,
} from './deferred'

describe('isDeferredBlobUri', () => {
  it('detects $binary=true query flag', () => {
    expect(isDeferredBlobUri('/rest/Doc(1)/file?$binary=true')).toBe(true)
    expect(isDeferredBlobUri('/rest/Doc(1)/file?$binary=true&$expand=1')).toBe(true)
    expect(isDeferredBlobUri('/rest/City(1)/photo?$imageformat=best')).toBe(false)
  })
})

describe('parseRestEntityRef', () => {
  it('parses parentheses and bracket keys', () => {
    expect(parseRestEntityRef('/rest/City(1)')).toEqual({
      dataclassName: 'City',
      entityKey: '1',
    })
    expect(parseRestEntityRef('/rest/City[9]/cars?$top=1')).toEqual({
      dataclassName: 'City',
      entityKey: '9',
    })
  })

  it('returns null for non-entity paths', () => {
    expect(parseRestEntityRef('/rest/City')).toBe(null)
    expect(parseRestEntityRef('/rest/$catalog')).toBe(null)
  })
})

describe('getDeferredRelation', () => {
  it('returns uri/key for a non-image deferred relation', () => {
    expect(getDeferredRelation({ __deferred: { uri: '/rest/City(1)', __KEY: '1' } })).toEqual({
      uri: '/rest/City(1)',
      key: '1',
      image: undefined,
    })
  })

  it('ignores images and blob URIs', () => {
    expect(getDeferredRelation({ __deferred: { uri: '/rest/City(1)/photo', image: true } })).toBe(
      null
    )
    expect(getDeferredRelation({ __deferred: { uri: '/rest/Doc(1)/file?$binary=true' } })).toBe(
      null
    )
  })
})

describe('shouldTreatDeferredRelationAsNull', () => {
  const rel = { uri: '/rest/MATERIAL(0)', key: '0' }

  it('is true only when the setting is on and the key is 0', () => {
    expect(shouldTreatDeferredRelationAsNull(rel, true)).toBe(true)
    expect(shouldTreatDeferredRelationAsNull(rel, false)).toBe(false)
    expect(shouldTreatDeferredRelationAsNull({ uri: '/rest/MATERIAL(1)', key: '1' }, true)).toBe(
      false
    )
    expect(shouldTreatDeferredRelationAsNull(null, true)).toBe(false)
  })
})

describe('getDeferredBlobUrl', () => {
  it('returns null for non-blob deferred values', () => {
    expect(getDeferredBlobUrl({ __deferred: { uri: '/rest/City(1)' } })).toBe(null)
    expect(getDeferredBlobUrl({ __deferred: { uri: '/rest/City(1)/photo', image: true } })).toBe(
      null
    )
  })
})
