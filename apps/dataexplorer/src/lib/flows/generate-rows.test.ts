import { describe, expect, test } from 'bun:test'
import {
  buildGenerateEntities,
  entityAttr,
  prepareGenerateFields,
  prepareGenerateFieldValue,
  repeatEachItems,
  resolveZipValues,
} from './generate-rows'

describe('prepareGenerateFields', () => {
  test('keeps $faker templates unresolved so createMany can vary each row', () => {
    const fields = prepareGenerateFields(
      { firstname: '{{$faker.person.firstName}}', city: '{{vars.city}}' },
      (s) => s.replace('{{vars.city}}', '"Lyon"')
    )
    expect(fields.firstname).toBe('{{$faker.person.firstName}}')
    expect(fields.city).toBe('Lyon')
    const rows = buildGenerateEntities(fields, 2, [])
    expect(rows).toHaveLength(2)
    expect(rows[0]?.firstname).toBe('{{$faker.person.firstName}}')
    expect(rows[1]?.firstname).toBe('{{$faker.person.firstName}}')
    expect(rows[0]).not.toBe(rows[1])
  })

  test('leaves $auto templates intact', () => {
    expect(prepareGenerateFieldValue('{{$auto|min:1|step:1}}', () => '1')).toBe(
      '{{$auto|min:1|step:1}}'
    )
  })

  test('leaves $pick templates intact', () => {
    expect(prepareGenerateFieldValue('{{$pick|from:ds.Company.ID}}', () => 'nope')).toBe(
      '{{$pick|from:ds.Company.ID}}'
    )
  })
})

describe('zip generate rows', () => {
  test('assigns sequential IDs from a parent entity list', () => {
    const col = resolveZipValues(
      { field: 'address', from: 'nodes.addr.stdout.entities' },
      {
        nodes: {
          addr: { stdout: { entities: [{ ID: 10 }, { ID: 11 }, { __KEY: '12' }] } },
        },
      }
    )
    expect(col.values).toEqual([10, 11, '12'])
    const rows = buildGenerateEntities({ name: '{{$faker.company.name}}' }, 3, [col])
    expect(rows.map((row) => row.address)).toEqual([{ __KEY: 10 }, { __KEY: 11 }, { __KEY: '12' }])
  })

  test('keeps scalar values on storage FK fields', () => {
    const rows = buildGenerateEntities({}, 2, [
      { field: 'address_id', values: [1, 2] },
      { field: 'comp_id', values: [9, 9] },
    ])
    expect(rows[0]).toEqual({ address_id: 1, comp_id: 9 })
  })

  test('reads ID from __KEY when ID is missing', () => {
    expect(entityAttr({ __KEY: '9' }, 'ID')).toBe('9')
  })
})

describe('repeatEachItems', () => {
  test('repeats two parents three times each', () => {
    const out = repeatEachItems([{ ID: 1 }, { ID: 2 }], () => 3)
    expect(out).toHaveLength(6)
    expect(out.map((row) => (row as { ID: number }).ID)).toEqual([1, 1, 1, 2, 2, 2])
  })
})
