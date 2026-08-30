import { describe, expect, test } from 'bun:test'
import type { ProjectCatalog } from '../catalog/project-catalog'
import { buildCatalogPermissionTree, flattenCatalogPermissionTree } from './catalog-tree'

describe('roles-catalog-tree', () => {
  const catalog: ProjectCatalog = {
    classes: [],
    singletons: [],
    resources: [
      { applyTo: 'ds', type: 'datastore', label: 'ds' },
      { applyTo: 'ds.hello', type: 'dsMethod', label: 'ds.hello' },
      { applyTo: 'Agency', type: 'dataclass', label: 'Agency' },
      { applyTo: 'Agency.name', type: 'attribute', label: 'Agency.name' },
      { applyTo: 'Agency.save', type: 'entityMethod', label: 'Agency.save' },
      { applyTo: 'Files', type: 'singleton', label: 'Files' },
      { applyTo: 'Files.get', type: 'singletonMethod', label: 'Files.get' },
    ],
  }

  test('groups ds methods, dataclasses, attrs, and singletons', () => {
    const tree = buildCatalogPermissionTree(catalog)
    expect(tree.datastore.applyTo).toBe('ds')
    expect(tree.dsMethods.map((m) => m.applyTo)).toEqual(['ds.hello'])
    expect(tree.dataClasses).toHaveLength(1)
    expect(tree.dataClasses[0].attributes.map((a) => a.applyTo)).toEqual(['Agency.name'])
    expect(tree.dataClasses[0].methods.map((m) => m.applyTo)).toEqual(['Agency.save'])
    expect(tree.singletons[0].methods.map((m) => m.applyTo)).toEqual(['Files.get'])
  })

  test('flattens with collapsed dataclass children by default', () => {
    const tree = buildCatalogPermissionTree(catalog)
    const rows = flattenCatalogPermissionTree(tree, {
      dsCollapsed: false,
      collapsed: {},
    })
    const ids = rows.map((r) => r.id)
    expect(ids).toContain('ds')
    expect(ids).toContain('dsm:ds.hello')
    expect(ids).toContain('dc:Agency')
    expect(ids).not.toContain('dca:Agency.name')
    expect(ids).toContain('sing:Files')
    expect(ids).not.toContain('singm:Files.get')
  })

  test('expands dataclass when collapse map says open', () => {
    const tree = buildCatalogPermissionTree(catalog)
    const rows = flattenCatalogPermissionTree(tree, {
      dsCollapsed: false,
      collapsed: { 'dc:Agency': false },
    })
    expect(rows.map((r) => r.id)).toContain('dca:Agency.name')
    expect(rows.map((r) => r.id)).toContain('dcm:Agency.save')
  })
})
