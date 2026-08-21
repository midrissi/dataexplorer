import { describe, expect, test } from 'bun:test'
import {
  attachCreatedEntitySelection,
  buildCreatedEntitySelectionPayload,
  createdKeysEntitySetFilter,
  emptyCreatedEntitySelection,
  entityKeysFromCreatedRows,
} from './created-selection'

describe('entityKeysFromCreatedRows', () => {
  test('prefers catalog primary key over __KEY', () => {
    expect(
      entityKeysFromCreatedRows(
        [
          { id: '9', __KEY: '9', ID: 42 },
          { id: '10', __KEY: '10', ID: 43 },
        ],
        'ID'
      )
    ).toEqual([42, 43])
  })

  test('falls back to __KEY / id when no primary key', () => {
    expect(
      entityKeysFromCreatedRows([{ id: '1', __KEY: '1' }, { id: 'abc', __KEY: 'abc' }, { id: '' }])
    ).toEqual([1, 'abc'])
  })
})

describe('createdKeysEntitySetFilter', () => {
  test('builds PK in :1 filter', () => {
    expect(createdKeysEntitySetFilter('ID', [1, 2])).toEqual({
      filter: 'ID in :1',
      filterParams: [{ type: 'json', value: '[1,2]' }],
    })
  })

  test('returns null without PK or keys', () => {
    expect(createdKeysEntitySetFilter('', [1])).toBeNull()
    expect(createdKeysEntitySetFilter('ID', [])).toBeNull()
  })
})

describe('buildCreatedEntitySelectionPayload', () => {
  test('empty selection', () => {
    const empty = emptyCreatedEntitySelection('Employee')
    expect(empty.count).toBe(0)
    expect(empty.entitySetId).toBe('')
    expect(empty.pagination.totalPages).toBe(0)
  })

  test('includes entity set uri when provided', () => {
    const rows = [{ id: '1', __KEY: '1' }]
    const payload = buildCreatedEntitySelectionPayload('Employee', rows, {
      id: 'ES1',
      uri: '/rest/Employee/$entityset/ES1',
    })
    expect(payload.entitySetId).toBe('ES1')
    expect(payload.__ENTITYSET).toBe('/rest/Employee/$entityset/ES1')
    expect(payload.count).toBe(1)
  })
})

describe('attachCreatedEntitySelection', () => {
  test('calls createEntitySet with primary key in :1', async () => {
    const calls: unknown[] = []
    const result = await attachCreatedEntitySelection(
      'Employee',
      [{ id: '9', __KEY: '9', ID: 9 }],
      async (dc, params) => {
        calls.push({ dc, params })
        return {
          id: 'SET',
          uri: '/rest/Employee/$entityset/SET',
          dataclass: dc,
          count: 1,
        }
      },
      { primaryKey: 'ID' }
    )
    expect(calls).toEqual([
      {
        dc: 'Employee',
        params: {
          filter: 'ID in :1',
          filterParams: [{ type: 'json', value: '[9]' }],
        },
      },
    ])
    expect(result.entitySetId).toBe('SET')
  })

  test('falls back without set when createEntitySet throws', async () => {
    const warnings: string[] = []
    const result = await attachCreatedEntitySelection(
      'Employee',
      [{ id: '1', __KEY: '1', ID: 1 }],
      async () => {
        throw new Error('boom')
      },
      {
        primaryKey: 'ID',
        onWarn: (msg) => warnings.push(msg),
      }
    )
    expect(result.entitySetId).toBe('')
    expect(warnings[0]).toContain('boom')
  })
})
