import { describe, expect, it } from 'bun:test'
import { asOrbitSchema } from './load-relations'

describe('asOrbitSchema', () => {
  it('preserves foreignKey for many-to-one attributes', () => {
    const schema = asOrbitSchema({
      dataclass: 'CUST_ORDER',
      key: 'ID',
      attributes: [
        {
          name: 'customer',
          kind: 'relatedEntity',
          type: 'CUSTOMER',
          foreignKey: 'ID_Customer',
        },
      ],
    } as Parameters<typeof asOrbitSchema>[0])

    expect(schema.attributes[0]?.foreignKey).toBe('ID_Customer')
  })
})
