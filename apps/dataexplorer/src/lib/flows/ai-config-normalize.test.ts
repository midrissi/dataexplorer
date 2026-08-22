import { describe, expect, it } from 'bun:test'
import './blocks'
import {
  coerceQueryFilter,
  constrainAiNodeConfig,
  normalizeAiNodeConfig,
  normalizeAiTemplateValue,
  normalizeCreateGenerateConfig,
  normalizeForConfig,
  normalizeLogConfig,
  normalizeLoopFieldTemplates,
  normalizePurgeConfig,
  normalizeQueryConfig,
  remapFieldsToCatalogAttributes,
} from './ai-config-normalize'
import { resolveQueryItems } from './query-config'

describe('coerceQueryFilter', () => {
  it('keeps 4D REST strings', () => {
    expect(coerceQueryFilter('firstname begin "M"')).toBe('firstname begin "M"')
  })

  it('converts object startsWith filters', () => {
    expect(
      coerceQueryFilter({
        firstname: { startsWith: 'M' },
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

describe('normalizeAiTemplateValue', () => {
  it('rewrites random.*() helpers to $faker templates', () => {
    expect(normalizeAiTemplateValue('random.firstName()')).toBe('{{$faker.person.firstName}}')
    expect(normalizeAiTemplateValue('random.email()')).toBe('{{$faker.internet.email}}')
    expect(normalizeAiTemplateValue('random.string()')).toBe('{{$faker.string.alphanumeric}}')
    expect(normalizeAiTemplateValue('random.logo()')).toBe('{{$faker.company.logo}}')
  })

  it('wraps bare $faker paths', () => {
    expect(normalizeAiTemplateValue('$faker.person.lastName')).toBe('{{$faker.person.lastName}}')
  })
})

describe('normalizeCreateGenerateConfig', () => {
  it('rewrites field values to $faker templates', () => {
    expect(
      normalizeCreateGenerateConfig({
        dataClass: 'Employee',
        count: 100,
        fields: {
          firstname: 'random.firstName()',
          mail: 'random.email()',
          role: 'user',
        },
      })
    ).toEqual({
      dataClass: 'Employee',
      count: 100,
      fields: {
        firstname: '{{$faker.person.firstName}}',
        mail: '{{$faker.internet.email}}',
        role: 'user',
      },
    })
  })
})

describe('normalizeForConfig', () => {
  it('clears mistaken {{nodes.<id>.in}} sources', () => {
    expect(normalizeForConfig({ source: '{{nodes.generate_employees.in}}' })).toEqual({
      source: '',
    })
  })

  it('rewrites {{inputs.<other>}} to {{inputs.in}}', () => {
    expect(normalizeForConfig({ source: '{{inputs.generate_employees}}' })).toEqual({
      source: '{{inputs.in}}',
    })
  })

  it('strips invalid nested body', () => {
    expect(
      normalizeForConfig({
        source: '',
        body: [{ type: 'create', config: { dataClass: 'User' } }],
      })
    ).toEqual({ source: '' })
  })

  it('coerces numeric source to string', () => {
    expect(normalizeForConfig({ source: 10 })).toEqual({ source: '10' })
  })
})

describe('constrainAiNodeConfig', () => {
  it('maps for from/to onto source and drops unknown keys', () => {
    expect(
      constrainAiNodeConfig('for', {
        source: '',
        from: 1,
        to: 10,
      })
    ).toEqual({ source: 10 })
  })

  it('maps opTake limit → count and prunes extras', () => {
    expect(
      constrainAiNodeConfig('opTake', {
        limit: 5,
        bogus: true,
      })
    ).toEqual({ count: 5 })
  })

  it('normalizeAiNodeConfig applies constrain then for coerce', () => {
    expect(
      normalizeAiNodeConfig('for', {
        source: '',
        from: 1,
        to: 10,
        body: [],
      })
    ).toEqual({ source: '10' })
  })
})

describe('remapFieldsToCatalogAttributes', () => {
  it('maps email to mail when catalog has mail', () => {
    const result = remapFieldsToCatalogAttributes(
      {
        firstname: '{{$faker.person.firstName}}',
        email: '{{$faker.internet.email}}',
        phone: '{{$faker.phone.number}}',
      },
      ['ID', 'firstname', 'lastname', 'mail', 'phone', 'ID_agency', 'photo', 'birthdate']
    )
    expect(result.fields).toEqual({
      firstname: '{{$faker.person.firstName}}',
      mail: '{{$faker.internet.email}}',
      phone: '{{$faker.phone.number}}',
    })
    expect(result.remapped).toEqual([{ from: 'email', to: 'mail' }])
    expect(result.unknown).toEqual([])
  })

  it('reports unknown keys that are not in the catalog', () => {
    const result = remapFieldsToCatalogAttributes({ email: 'x', notAField: 'y' }, ['mail'])
    expect(result.fields.mail).toBe('x')
    expect(result.fields.notAField).toBe('y')
    expect(result.unknown).toEqual(['notAField'])
  })
})

describe('normalizeLoopFieldTemplates', () => {
  it('rewrites item.ID to item.__KEY', () => {
    expect(
      normalizeLoopFieldTemplates({
        fields: { ID_employee: '{{item.ID}}', mail: '{{item.mail}}' },
      })
    ).toEqual({
      fields: { ID_employee: '{{item.__KEY}}', mail: '{{item.mail}}' },
    })
  })

  it('rewrites $item. to item.', () => {
    expect(
      normalizeLoopFieldTemplates({
        fields: { mail: '{{$item.mail}}', ID_employee: '{{$item.__KEY}}' },
      })
    ).toEqual({
      fields: { mail: '{{item.mail}}', ID_employee: '{{item.__KEY}}' },
    })
  })
})

describe('normalizePurgeConfig', () => {
  it('promotes empty-filter query mode to all and merges dataClasses', () => {
    expect(
      normalizePurgeConfig({
        mode: 'query',
        dataClass: 'Employee',
        dataClasses: [],
        filter: '',
        entitySetId: '',
      })
    ).toEqual({
      mode: 'all',
      dataClasses: ['Employee'],
      dataClass: 'Employee',
      filter: '',
      entitySetId: '',
    })
  })

  it('keeps multiple dataClasses for a full wipe', () => {
    expect(
      normalizePurgeConfig({
        mode: 'all',
        dataClasses: ['User', 'Employee'],
        dataClass: '',
        filter: '',
        entitySetId: '',
      })
    ).toEqual({
      mode: 'all',
      dataClasses: ['User', 'Employee'],
      dataClass: '',
      filter: '',
      entitySetId: '',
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
