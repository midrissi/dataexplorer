import { describe, expect, test } from 'bun:test'
import {
  classifyCatalogError,
  projectCatalogFromLsp,
  type LspDatabaseCatalog,
} from './project-catalog'

describe('projectCatalogFromLsp', () => {
  test('always includes ds datastore resource', () => {
    const catalog = projectCatalogFromLsp({})
    expect(catalog.resources).toEqual([{ applyTo: 'ds', type: 'datastore', label: 'ds' }])
    expect(catalog.classes).toEqual([])
    expect(catalog.singletons).toEqual([])
  })

  test('maps datastore methods, dataclasses, attributes, and ORDA methods', () => {
    const raw: LspDatabaseCatalog = {
      methods: [{ name: 'makeId', applyTo: 'dataStore' }],
      dataClasses: [
        {
          name: 'Customers',
          className: 'CustomersEntity',
          attributes: [{ name: 'name' }, { name: 'email' }],
          methods: [
            { name: 'allActive', applyTo: 'dataClass' },
            { name: 'fullName', applyTo: 'entity' },
            { name: 'queryByCity', applyTo: 'entityCollection' },
          ],
        },
      ],
    }

    const catalog = projectCatalogFromLsp(raw)
    expect(catalog.resources).toContainEqual({
      applyTo: 'ds.makeId',
      type: 'dsMethod',
      label: 'ds.makeId',
    })
    expect(catalog.resources).toContainEqual({
      applyTo: 'Customers',
      type: 'dataclass',
      label: 'Customers',
    })
    expect(catalog.resources).toContainEqual({
      applyTo: 'Customers.name',
      type: 'attribute',
      label: 'Customers.name',
    })
    expect(catalog.resources).toContainEqual({
      applyTo: 'Customers.allActive',
      type: 'dataclassMethod',
      label: 'Customers.allActive',
    })
    expect(catalog.resources).toContainEqual({
      applyTo: 'Customers.fullName',
      type: 'entityMethod',
      label: 'Customers.fullName',
    })
    expect(catalog.resources).toContainEqual({
      applyTo: 'Customers.queryByCity',
      type: 'entityselMethod',
      label: 'Customers.queryByCity',
    })
  })

  test('maps singletons into classes, singletons, and resources', () => {
    const raw: LspDatabaseCatalog = {
      singletons: [
        {
          name: 'WebHandler',
          methods: [
            { name: 'handle', exposed: true },
            { name: 'handle', exposed: false },
            { name: 'setup', exposed: false },
          ],
        },
      ],
    }

    const catalog = projectCatalogFromLsp(raw)
    expect(catalog.singletons).toEqual([
      {
        name: 'WebHandler',
        singleton: true,
        methods: [
          { name: 'handle', exposed: true },
          { name: 'setup', exposed: false },
        ],
      },
    ])
    expect(catalog.classes).toEqual(catalog.singletons)
    expect(catalog.resources).toContainEqual({
      applyTo: 'WebHandler',
      type: 'singleton',
      label: 'WebHandler',
    })
    expect(catalog.resources).toContainEqual({
      applyTo: 'WebHandler.handle',
      type: 'singletonMethod',
      label: 'WebHandler.handle',
    })
  })

  test('tolerates null / undefined input', () => {
    expect(projectCatalogFromLsp(null).resources[0]?.applyTo).toBe('ds')
    expect(projectCatalogFromLsp(undefined).resources[0]?.applyTo).toBe('ds')
  })
})

describe('classifyCatalogError', () => {
  test('detects method not found', () => {
    expect(classifyCatalogError(new Error('LSP error -32601')).errorCode).toBe(
      'method-not-found'
    )
    expect(classifyCatalogError(new Error('Method not found')).errorCode).toBe(
      'method-not-found'
    )
  })

  test('detects unavailable / timeout', () => {
    expect(classifyCatalogError(new Error('LSP request timed out: database/catalog')).errorCode).toBe(
      'lsp-unavailable'
    )
  })

  test('falls back to request-failed', () => {
    expect(classifyCatalogError(new Error('boom')).errorCode).toBe('request-failed')
  })
})
