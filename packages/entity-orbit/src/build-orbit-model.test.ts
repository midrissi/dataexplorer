import { describe, expect, it } from 'bun:test'
import { buildOrbitModel } from './build-orbit-model'

describe('buildOrbitModel', () => {
  const schema = {
    dataclass: 'Employee',
    attributes: [
      { name: 'fullName', kind: 'storage', identifying: true },
      { name: 'employer', kind: 'relatedEntity', type: 'Company' },
      { name: 'reservations', kind: 'relatedEntities', type: 'ReservationSelection' },
    ],
  }

  it('puts the current __KEY in the center and relations on rings', () => {
    const model = buildOrbitModel({
      dataclassName: 'Employee',
      schema,
      entity: {
        __KEY: '42',
        fullName: 'Ada Lovelace',
        employer: { __deferred: { uri: '/rest/Employee(42)/employer', __KEY: '7' } },
        reservations: { __deferred: { uri: '/rest/Employee(42)/reservations' } },
      },
    })

    expect(model.center).toEqual({
      dataclassName: 'Employee',
      entityKey: '42',
      label: 'Ada Lovelace',
    })
    expect(model.rings).toEqual([
      expect.objectContaining({
        relation: 'employer',
        kind: 'relatedEntity',
        targetDataclass: 'Company',
        count: 1,
        entityKey: '7',
      }),
      expect.objectContaining({
        relation: 'reservations',
        kind: 'relatedEntities',
        targetDataclass: 'Reservation',
        count: 0,
      }),
    ])
  })

  it('infers relations from the entity when no schema is given', () => {
    const model = buildOrbitModel({
      dataclassName: 'Company',
      entity: {
        __KEY: '1',
        name: 'Acme',
        staff: { __ENTITIES: [], __COUNT: 3, __ENTITYSET: 'S1' },
      },
    })
    expect(model.rings).toEqual([
      expect.objectContaining({
        relation: 'staff',
        kind: 'relatedEntities',
        count: 3,
        entitySetId: 'S1',
      }),
    ])
  })
})
