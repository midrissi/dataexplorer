import { describe, expect, test } from 'bun:test'
import {
  attachCreatedEntitySelection,
  buildCreatedEntitySelectionPayload,
  emptyCreatedEntitySelection,
  entityKeysFromCreatedRows,
} from './created-selection'

describe('entityKeysFromCreatedRows', () => {
  test('coerces numeric strings and skips empties', () => {
    expect(
      entityKeysFromCreatedRows([{ id: '1', __KEY: '1' }, { id: 'abc', __KEY: 'abc' }, { id: '' }])
    ).toEqual([1, 'abc'])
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
  test('calls createEntitySet with __KEY in :1', async () => {
    const calls: unknown[] = []
    const result = await attachCreatedEntitySelection(
      'Employee',
      [{ id: '9', __KEY: '9' }],
      async (dc, params) => {
        calls.push({ dc, params })
        return {
          id: 'SET',
          uri: '/rest/Employee/$entityset/SET',
          dataclass: dc,
          count: 1,
        }
      }
    )
    expect(calls).toEqual([
      {
        dc: 'Employee',
        params: {
          filter: '__KEY in :1',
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
      [{ id: '1', __KEY: '1' }],
      async () => {
        throw new Error('boom')
      },
      (msg) => warnings.push(msg)
    )
    expect(result.entitySetId).toBe('')
    expect(warnings[0]).toContain('boom')
  })
})
