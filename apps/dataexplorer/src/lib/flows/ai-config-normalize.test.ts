import { describe, expect, it } from 'bun:test'
import { coerceQueryFilter, normalizeLogConfig, normalizeQueryConfig } from './ai-config-normalize'
import { resolveQueryItems } from './query-config'

describe('coerceQueryFilter', () => {
  it('keeps 4D REST strings', () => {
    expect(coerceQueryFilter('firstname begin "M"')).toBe('firstname begin "M"')
  })

  it('converts object startsWith filters', () => {
    expect(
      coerceQueryFilter({
        firstname: { ' startsWith': 'M' },
      })
    ).toBe('firstname begin "M"')
  })
})

describe('normalizeQueryConfig', () => {
  it('fills empty queries[] from top-level dataClass/filter/limit', () => {
    expect(
      normalizeQueryConfig({
        queries: [{ port: '', dataClass: '', filter: '', top: 100 }],
        dataClass: 'Employee',
        filter: { firstname: { startsWith: 'M' } },
        limit: 5,
      })
    ).toEqual({
      queries: [
        {
          port: '',
          dataClass: 'Employee',
          filter: 'firstname begin "M"',
          top: 5,
        },
      ],
    })
  })

  it('keeps populated queries rows and coerces their filters', () => {
    expect(
      normalizeQueryConfig({
        queries: [
          {
            port: 'Employee',
            dataClass: 'Employee',
            filter: { lastname: { begin: 'A' } },
            top: 10,
          },
        ],
      })
    ).toEqual({
      queries: [
        {
          port: 'Employee',
          dataClass: 'Employee',
          filter: 'lastname begin "A"',
          top: 10,
        },
      ],
    })
  })
})

describe('normalizeLogConfig', () => {
  it('rewrites {{inputs.<nodeId>}} log templates to {{inputs.in}}', () => {
    expect(
      normalizeLogConfig({
        message: '{{inputs.fetch_employees}}',
        level: 'info',
      })
    ).toEqual({
      message: '{{inputs.in}}',
      level: 'info',
    })
  })
})

describe('resolveQueryItems', () => {
  it('falls back to top-level dataClass when queries rows are empty', () => {
    const items = resolveQueryItems({
      queries: [{ port: '', dataClass: '', filter: '', top: 100 }],
      dataClass: 'Employee',
      filter: 'firstname begin "M"',
      top: 5,
    })
    expect(items).toEqual([
      {
        port: 'Employee',
        dataClass: 'Employee',
        filter: 'firstname begin "M"',
        top: 5,
      },
    ])
  })
})
