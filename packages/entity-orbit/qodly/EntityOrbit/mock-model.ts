import type { OrbitModel } from '../../src'

export const MOCK_ORBIT_MODEL: OrbitModel = {
  center: { dataclassName: 'Customer', entityKey: '42', label: 'Ada Lovelace' },
  rings: [
    {
      id: 'company',
      relation: 'company',
      kind: 'relatedEntity',
      targetDataclass: 'Company',
      count: 1,
      entityKey: '7',
      label: 'Acme',
    },
    {
      id: 'manager',
      relation: 'manager',
      kind: 'relatedEntity',
      targetDataclass: 'Employee',
      count: 0,
    },
    {
      id: 'orders',
      relation: 'orders',
      kind: 'relatedEntities',
      targetDataclass: 'Order',
      count: 12,
    },
    {
      id: 'invoices',
      relation: 'invoices',
      kind: 'relatedEntities',
      targetDataclass: 'Invoice',
      count: 3,
    },
    {
      id: 'contacts',
      relation: 'contacts',
      kind: 'relatedEntities',
      targetDataclass: 'Contact',
      count: 5,
    },
    {
      id: 'notes',
      relation: 'notes',
      kind: 'relatedEntities',
      targetDataclass: 'Note',
      count: 0,
    },
    {
      id: 'tags',
      relation: 'tags',
      kind: 'relatedEntities',
      targetDataclass: 'Tag',
      count: 0,
    },
  ],
}

export const ORBIT_LABELS = {
  center: (dataclassName: string, entityKey: string, label: string) =>
    `${label || dataclassName} (${entityKey})`,
  relatedEntity: (relation: string, dataclassName: string, entityKey: string | null) =>
    `${relation}: entity ${dataclassName} ${entityKey ? `#${entityKey}` : 'Empty'}`,
  relatedEntities: (relation: string, dataclassName: string, count: number) =>
    `${relation}: selection ${dataclassName} · ${count}`,
  kindEntity: 'Entity',
  kindSelection: 'Selection',
  emptyEntity: 'Empty',
}
