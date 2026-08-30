import { describe, expect, test } from 'bun:test'
import type { ProjectCatalog } from './project-catalog'
import type { SanitizedPrivilege } from './roles-document'
import {
  getInheritedResources,
  removeResourcesEverywhere,
  resetResources,
  resourceExistsInCatalog,
} from './roles-logic'

function priv(
  partial: Partial<SanitizedPrivilege> & Pick<SanitizedPrivilege, 'id' | 'privilege'>
): SanitizedPrivilege {
  return {
    includes: [],
    parents: [],
    resources: [],
    ...partial,
  }
}

describe('roles-logic', () => {
  test('getInheritedResources merges checked actions from includes and guest', () => {
    const guest = priv({
      id: 'g',
      privilege: 'guest',
      resources: [
        {
          resource: 'Agency',
          type: 'dataclass',
          permissions: [
            { name: 'read', checked: true },
            { name: 'create', checked: false },
            { name: 'update', checked: false },
            { name: 'drop', checked: false },
            { name: 'execute', checked: false },
          ],
        },
      ],
    })
    const child = priv({
      id: 'c',
      privilege: 'Child',
      resources: [
        {
          resource: 'Car',
          type: 'dataclass',
          permissions: [
            { name: 'read', checked: true },
            { name: 'create', checked: true },
            { name: 'update', checked: false },
            { name: 'drop', checked: false },
            { name: 'execute', checked: false },
          ],
        },
      ],
    })
    const parent = priv({
      id: 'p',
      privilege: 'Parent',
      includes: ['c'],
      resources: [],
    })
    const dict = { g: guest, c: child, p: parent }
    const merged = getInheritedResources('p', dict)
    const car = merged.find((r) => r.resource === 'Car')
    const agency = merged.find((r) => r.resource === 'Agency')
    expect(car?.permissions.find((p) => p.name === 'read')?.from).toEqual(['c'])
    expect(car?.permissions.find((p) => p.name === 'read')?.checked).toBe(false)
    expect(agency?.permissions.find((p) => p.name === 'read')?.from).toEqual(['g'])
  })

  test('resetResources clears local configured resources', () => {
    const privilege = priv({
      id: 'p',
      privilege: 'Parent',
      resources: [
        {
          resource: 'Agency',
          type: 'dataclass',
          permissions: [{ name: 'read', checked: true }],
        },
      ],
    })
    const next = resetResources('p', { p: privilege })
    expect(next.p.resources).toEqual([])
  })

  test('removeResourcesEverywhere strips matching resources', () => {
    const a = priv({
      id: 'a',
      privilege: 'A',
      resources: [
        {
          resource: 'Gone',
          type: 'dataclass',
          permissions: [{ name: 'read', checked: true }],
        },
        {
          resource: 'Keep',
          type: 'dataclass',
          permissions: [{ name: 'read', checked: true }],
        },
      ],
    })
    const next = removeResourcesEverywhere([{ applyTo: 'Gone', type: 'dataclass' }], {
      a,
    })
    expect(next.a.resources.map((r) => r.resource)).toEqual(['Keep'])
  })

  test('resourceExistsInCatalog matches applyTo and type', () => {
    const catalog: ProjectCatalog = {
      classes: [],
      singletons: [],
      resources: [{ applyTo: 'Agency', type: 'dataclass', label: 'Agency' }],
    }
    expect(resourceExistsInCatalog({ resource: 'Agency', type: 'dataclass' }, catalog)).toBe(true)
    expect(resourceExistsInCatalog({ resource: 'Missing', type: 'dataclass' }, catalog)).toBe(false)
  })
})
