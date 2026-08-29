import { describe, expect, it } from 'bun:test'
import { parseRelationValue } from './parse-relation'

describe('parseRelationValue', () => {
  it('reads a deferred relatedEntity from __KEY', () => {
    expect(
      parseRelationValue({
        __deferred: { uri: '/rest/Employee(1)/employer', __KEY: '7' },
      })
    ).toEqual({
      kind: 'relatedEntity',
      count: 1,
      entityKey: '7',
      label: null,
      uri: '/rest/Employee(1)/employer',
      entitySetId: null,
    })
  })

  it('treats a deferred value without __KEY as relatedEntities', () => {
    expect(
      parseRelationValue({
        __deferred: { uri: '/rest/Company(7)/staff' },
      })
    ).toMatchObject({
      kind: 'relatedEntities',
      count: 0,
      uri: '/rest/Company(7)/staff',
    })
  })

  it('reads expanded selections and arrays', () => {
    expect(
      parseRelationValue({
        __ENTITIES: [{ __KEY: '1' }],
        __COUNT: 12,
        __ENTITYSET: 'ES1',
      })
    ).toMatchObject({ kind: 'relatedEntities', count: 12, entitySetId: 'ES1' })
    expect(parseRelationValue([{ __KEY: '1' }, { __KEY: '2' }])?.count).toBe(2)
  })

  it('treats a zero key as empty', () => {
    expect(
      parseRelationValue({
        __deferred: { uri: '/rest/Employee(1)/employer', __KEY: '0' },
      })?.kind
    ).toBe('relatedEntities')
  })
})
