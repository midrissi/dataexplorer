import { describe, expect, it } from 'bun:test'
import {
  applyDataInitRelations,
  buildDataInitRelFilter,
  coerceDataInitCell,
  parseDataInitCsvRows,
  parseDataInitRelHeader,
} from './data-init-csv'

describe('buildDataInitRelFilter', () => {
  it('quotes values like dataInitSingleton (incl. alphanumeric codes)', () => {
    expect(buildDataInitRelFilter('code', '2A')).toBe("code = '2A'")
    expect(buildDataInitRelFilter('label', 'Airport')).toBe("label = 'Airport'")
    expect(buildDataInitRelFilter('code', "O'Brien")).toBe("code = 'O\\'Brien'")
  })
})

describe('parseDataInitRelHeader', () => {
  it('parses $rel_DataClass_attr_relation', () => {
    expect(parseDataInitRelHeader('$rel_Region_code_region')).toEqual({
      dataClass: 'Region',
      attribute: 'code',
      relation: 'region',
    })
    expect(parseDataInitRelHeader('$rel_CategoryAgency_label_category')).toEqual({
      dataClass: 'CategoryAgency',
      attribute: 'label',
      relation: 'category',
    })
    expect(parseDataInitRelHeader('$rel_DefectCategory_label_category')).toEqual({
      dataClass: 'DefectCategory',
      attribute: 'label',
      relation: 'category',
    })
  })

  it('rejects non-rel headers', () => {
    expect(parseDataInitRelHeader('label')).toBeNull()
    expect(parseDataInitRelHeader('$rel_only_three')).toBeNull()
    expect(parseDataInitRelHeader('rel_Region_code_region')).toBeNull()
  })
})

describe('parseDataInitCsvRows', () => {
  it('parses semicolon CSV with booleans and relation headers', () => {
    const rows = parseDataInitCsvRows(
      'label;$rel_OptionCategory_label_category;price;GPS\nSnow shovel;Outdoor;1;True\n'
    )
    expect(rows).toEqual([
      {
        label: 'Snow shovel',
        $rel_OptionCategory_label_category: 'Outdoor',
        price: '1',
        GPS: true,
      },
    ])
  })

  it('keeps Corsican department codes as strings on $rel columns', () => {
    const rows = parseDataInitCsvRows('name;$rel_Department_code_department\nAjaccio;2A\n')
    expect(rows).toEqual([{ name: 'Ajaccio', $rel_Department_code_department: '2A' }])
  })

  it('parses a simple header + data row', () => {
    expect(parseDataInitCsvRows('label;code\nAirport;A\n')).toEqual([
      { label: 'Airport', code: 'A' },
    ])
  })
})

describe('coerceDataInitCell', () => {
  it('maps True/False', () => {
    expect(coerceDataInitCell('True')).toBe(true)
    expect(coerceDataInitCell('False')).toBe(false)
    expect(coerceDataInitCell('Airport')).toBe('Airport')
  })
})

describe('applyDataInitRelations', () => {
  it('replaces $rel headers with related entity stubs', async () => {
    const resolved = await applyDataInitRelations(
      [
        {
          name: 'Agency A',
          $rel_CategoryAgency_label_category: 'Airport',
          $rel_Department_code_department: '75',
        },
      ],
      async (dataClass, attribute, value) => {
        if (dataClass === 'CategoryAgency' && attribute === 'label' && value === 'Airport') {
          return { __KEY: '1' }
        }
        if (dataClass === 'Department' && attribute === 'code' && value === '75') {
          return { __KEY: '42' }
        }
        return null
      }
    )
    expect(resolved).toEqual([
      {
        name: 'Agency A',
        category: { __KEY: '1' },
        department: { __KEY: '42' },
      },
    ])
  })

  it('omits unresolved relations and caches lookups', async () => {
    let calls = 0
    const resolved = await applyDataInitRelations(
      [
        { label: 'a', $rel_Region_code_region: '84' },
        { label: 'b', $rel_Region_code_region: '84' },
        { label: 'c', $rel_Region_code_region: '999' },
      ],
      async () => {
        calls += 1
        return calls === 1 ? { __KEY: '10' } : null
      }
    )
    expect(calls).toBe(2)
    expect(resolved[0]).toEqual({ label: 'a', region: { __KEY: '10' } })
    expect(resolved[1]).toEqual({ label: 'b', region: { __KEY: '10' } })
    expect(resolved[2]).toEqual({ label: 'c' })
  })
})
