import { describe, expect, test } from 'bun:test'
import {
  asEntitySelection,
  entitySelectionNeedsFetch,
  parseEntitySetId,
  stampEntitiesWithDataclass,
} from './entity-selection'

describe('entity-selection', () => {
  test('parseEntitySetId from URI and bare id', () => {
    expect(parseEntitySetId('/rest/Car/$entityset/ABC-123')).toBe('ABC-123')
    expect(parseEntitySetId('ABC-123')).toBe('ABC-123')
    expect(parseEntitySetId('')).toBe('')
  })

  test('asEntitySelection reads flow query pages', () => {
    const ref = asEntitySelection({
      dataclass: 'CategoryCar',
      entities: [{ __KEY: '1' }],
      pagination: { page: 1, limit: 100, total: 250, hasNext: true },
      entitySetId: 'SET1',
      filter: '',
    })
    expect(ref).not.toBeNull()
    if (!ref) return
    expect(ref.dataclass).toBe('CategoryCar')
    expect(ref.entitySetId).toBe('SET1')
    expect(ref.hasMore).toBe(true)
    expect(entitySelectionNeedsFetch(ref)).toBe(true)
  })

  test('asEntitySelection reads ORDA __ENTITIES shape', () => {
    const ref = asEntitySelection({
      __DATACLASS: 'Car',
      __ENTITIES: [{ __KEY: '9', __DATACLASS: 'Car' }],
      __COUNT: 3,
      __ENTITYSET: 'http://localhost/rest/Car/$entityset/XYZ',
    })
    expect(ref?.dataclass).toBe('Car')
    expect(ref?.entitySetId).toBe('XYZ')
    expect(ref?.total).toBe(3)
    expect(ref?.hasMore).toBe(true)
  })

  test('asEntitySelection reads ORDA __entityModel and stamps rows', () => {
    const ref = asEntitySelection({
      __entityModel: 'Agency',
      __ENTITIES: [{ __KEY: '1943' }, { __KEY: '1944' }],
      __COUNT: 2,
    })
    expect(ref?.dataclass).toBe('Agency')
    expect(ref?.entities).toEqual([
      { __KEY: '1943', __DATACLASS: 'Agency' },
      { __KEY: '1944', __DATACLASS: 'Agency' },
    ])
  })

  test('stampEntitiesWithDataclass preserves existing __DATACLASS', () => {
    expect(stampEntitiesWithDataclass([{ __KEY: '1', __DATACLASS: 'Car' }], 'Agency')).toEqual([
      { __KEY: '1', __DATACLASS: 'Car' },
    ])
  })

  test('plain arrays are not entity selections', () => {
    expect(asEntitySelection([{ a: 1 }])).toBeNull()
  })

  test('complete first page does not need fetch', () => {
    const ref = asEntitySelection({
      dataclass: 'Color',
      entities: [{ __KEY: '1' }, { __KEY: '2' }],
      pagination: { page: 1, limit: 100, total: 2, hasNext: false },
    })
    expect(ref).not.toBeNull()
    if (!ref) return
    expect(entitySelectionNeedsFetch(ref)).toBe(false)
  })
})
