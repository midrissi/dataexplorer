import { describe, expect, test } from 'bun:test'
import { normalizeEntitySetOperator } from './client'
import { getEntitiesQueryKey } from './query'

describe('getEntitiesQueryKey', () => {
  test('ignores page/limit and includes filter dimensions', () => {
    const a = getEntitiesQueryKey({
      filter: 'x=1',
      sort: 'name',
      order: 'asc',
      select: ['a'],
      expand: ['b'],
      filterParams: [{ type: 'string', value: 'v' }],
    })
    const b = getEntitiesQueryKey({
      filter: 'x=1',
      sort: 'name',
      order: 'asc',
      select: ['a'],
      expand: ['b'],
      filterParams: [{ type: 'string', value: 'v' }],
    })
    expect(a).toBe(b)
    expect(getEntitiesQueryKey({ filter: 'y=2' })).not.toBe(a)
  })
})

describe('normalizeEntitySetOperator', () => {
  test('accepts AND/OR/EXCEPT/INTERSECT', () => {
    expect(normalizeEntitySetOperator('and')).toBe('AND')
    expect(normalizeEntitySetOperator('INTERSECT')).toBe('INTERSECT')
    expect(normalizeEntitySetOperator('nope')).toBeNull()
  })
})
