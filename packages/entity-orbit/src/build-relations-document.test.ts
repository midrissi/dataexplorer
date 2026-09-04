import { describe, expect, test } from 'bun:test'
import {
  buildRelationsDocument,
  collapseRelationsNode,
  expandRelationsNode,
  focusRelationsNeighborhood,
  hideRelationsNode,
  unlinkRelationsEdge,
} from './build-relations-document'
import { edgeId, entityNodeId, nullNodeId } from './relations-document'
import type { OrbitSchema } from './types'

const schema: OrbitSchema = {
  dataclass: 'CUST_ORDER',
  key: 'ID',
  attributes: [
    { name: 'ID', kind: 'storage', type: 'long' },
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
    {
      name: 'cust_order_details',
      kind: 'relatedEntities',
      type: 'CUST_ORDER_DETAILSelection',
    },
  ],
}

describe('buildRelationsDocument', () => {
  test('first hop is many-to-one only and includes null relations', () => {
    const doc = buildRelationsDocument({
      dataclassName: 'CUST_ORDER',
      schema,
      entity: {
        __KEY: '46561',
        ID: 46561,
        ID_Customer: 451,
        customer: { __deferred: { uri: '/rest/CUSTOMER(451)', __KEY: 451 } },
        cust_address: null,
        cust_order_details: { __deferred: { uri: '/rest/CUST_ORDER(46561)/cust_order_details' } },
      },
    })

    const root = entityNodeId('CUST_ORDER', '46561')
    expect(doc.rootId).toBe(root)
    expect(doc.selectedId).toBe(root)
    expect(doc.nodes[root]?.expanded).toBe(true)

    const customerId = entityNodeId('CUSTOMER', '451')
    expect(doc.nodes[customerId]?.kind).toBe('entity')
    expect(doc.nodes[customerId]?.expanded).toBe(false)

    const nullAddress = nullNodeId(root, 'cust_address')
    expect(doc.nodes[nullAddress]?.kind).toBe('nullRelation')
    expect(doc.nodes[nullAddress]?.relation).toBe('cust_address')

    // 1:N must not appear as nodes
    expect(Object.values(doc.nodes).some((n) => n.relation === 'cust_order_details')).toBe(false)
    expect(Object.keys(doc.edges)).toHaveLength(2)
  })

  test('expand does not duplicate existing entity nodes', () => {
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
    expect(expanded.nodes[customerId]?.expanded).toBe(true)
    expect(expanded.nodes[entityNodeId('LOV_CITY', '3')]).toBeTruthy()
    const again = expandRelationsNode(expanded, customerId, {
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
    expect(Object.keys(again.nodes).filter((id) => id.includes('LOV_CITY')).length).toBe(1)
  })

  test('hide and collapse remove descendants from visible set', () => {
    const doc = buildRelationsDocument({
      dataclassName: 'CUST_ORDER',
      schema,
      entity: {
        __KEY: '1',
        customer: { __deferred: { uri: '/x', __KEY: 9 } },
        cust_address: null,
      },
    })
    const customerId = entityNodeId('CUSTOMER', '9')
    const hidden = hideRelationsNode(doc, customerId)
    expect(hidden.nodes[customerId]?.hidden).toBe(true)

    const collapsed = collapseRelationsNode(doc, doc.rootId)
    expect(collapsed.nodes[customerId]?.hidden).toBe(true)
    expect(collapsed.nodes[doc.rootId]?.expanded).toBe(false)
    expect(collapsed.nodes[doc.rootId]?.hidden).toBe(false)
  })

  test('unlink replaces target with a null-relation node', () => {
    const doc = buildRelationsDocument({
      dataclassName: 'CUST_ORDER',
      schema,
      entity: {
        __KEY: '1',
        customer: { __deferred: { uri: '/x', __KEY: 9 } },
        cust_address: null,
      },
    })
    const eid = edgeId(doc.rootId, 'customer')
    expect(doc.edges[eid]?.foreignKey).toBe('ID_Customer')
    const next = unlinkRelationsEdge(doc, eid)
    expect(next.edges[eid]?.target).toBe(nullNodeId(doc.rootId, 'customer'))
    expect(next.nodes[nullNodeId(doc.rootId, 'customer')]?.kind).toBe('nullRelation')
  })

  test('focusRelationsNeighborhood keeps only the node and its neighbors', () => {
    const doc = buildRelationsDocument({
      dataclassName: 'CUST_ORDER',
      schema,
      entity: {
        __KEY: '1',
        customer: { __deferred: { uri: '/x', __KEY: 9 } },
        cust_address: null,
      },
    })
    const customerId = entityNodeId('CUSTOMER', '9')
    const focused = focusRelationsNeighborhood(doc, customerId)
    expect(focused.nodes[customerId]?.hidden).toBe(false)
    expect(focused.nodes[doc.rootId]?.hidden).toBe(false)
    expect(focused.nodes[nullNodeId(doc.rootId, 'cust_address')]?.hidden).toBe(true)
  })
})
