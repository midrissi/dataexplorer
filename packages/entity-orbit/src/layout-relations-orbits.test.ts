import { describe, expect, test } from 'bun:test'
import { buildRelationsDocument, expandRelationsNode } from './build-relations-document'
import { layoutRelationsOrbits, orbitRadiusForCount } from './layout-relations-orbits'
import { entityNodeId, nullNodeId } from './relations-document'
import type { OrbitSchema } from './types'

const schema: OrbitSchema = {
  dataclass: 'CUST_ORDER',
  attributes: [
    {
      name: 'customer',
      kind: 'relatedEntity',
      type: 'CUSTOMER',
      foreignKey: 'ID_Customer',
    },
    {
      name: 'cust_address',
      kind: 'relatedEntity',
      type: 'CUST_ADDRESS',
      foreignKey: 'ID_Cust_Address',
    },
  ],
}

describe('orbitRadiusForCount', () => {
  test('stays within unit-space bounds', () => {
    expect(orbitRadiusForCount(2)).toBeGreaterThanOrEqual(0.28)
    expect(orbitRadiusForCount(20)).toBeLessThanOrEqual(0.42)
  })
})

describe('layoutRelationsOrbits', () => {
  test('places the center at 0.5/0.5 and children on one equal ring', () => {
    const doc = buildRelationsDocument({
      dataclassName: 'CUST_ORDER',
      schema,
      entity: {
        __KEY: '1',
        customer: { __deferred: { uri: '/x', __KEY: 9 } },
        cust_address: null,
      },
    })
    const layout = layoutRelationsOrbits(doc)
    expect(layout.centerId).toBe(doc.rootId)
    expect(layout.positions[doc.rootId]).toEqual({ x: 0.5, y: 0.5 })

    const customer = layout.positions[entityNodeId('CUSTOMER', '9')]
    const empty = layout.positions[nullNodeId(doc.rootId, 'cust_address')]
    expect(customer).toBeTruthy()
    expect(empty).toBeTruthy()
    const r1 = Math.hypot(customer?.x - 0.5, customer?.y - 0.5)
    const r2 = Math.hypot(empty?.x - 0.5, empty?.y - 0.5)
    expect(Math.abs(r1 - r2)).toBeLessThan(0.001)
    expect(layout.rings).toHaveLength(1)
    expect(layout.spokes).toHaveLength(2)
  })

  test('layouts around an explicit centerId after expand', () => {
    const root = buildRelationsDocument({
      dataclassName: 'CUST_ORDER',
      schema,
      entity: {
        __KEY: '1',
        customer: { __deferred: { uri: '/x', __KEY: 9 } },
        cust_address: null,
      },
    })
    const customerId = entityNodeId('CUSTOMER', '9')
    const expanded = expandRelationsNode(root, customerId, {
      dataclassName: 'CUSTOMER',
      schema: {
        dataclass: 'CUSTOMER',
        attributes: [
          {
            name: 'lov_city',
            kind: 'relatedEntity',
            type: 'LOV_CITY',
            foreignKey: 'ID_City',
          },
        ],
      },
      entity: {
        __KEY: '9',
        lov_city: { __deferred: { uri: '/y', __KEY: 3 } },
      },
    })
    const layout = layoutRelationsOrbits(expanded, { centerId: customerId })
    expect(layout.centerId).toBe(customerId)
    expect(layout.positions[customerId]).toEqual({ x: 0.5, y: 0.5 })
    const cityId = entityNodeId('LOV_CITY', '3')
    expect(layout.positions[cityId]).toBeTruthy()
    expect(layout.rings[0]?.parentId).toBe(customerId)
  })
})
