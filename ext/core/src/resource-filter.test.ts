import { describe, expect, test } from 'bun:test'
import type { CatalogResourceOption } from './project-catalog'
import {
  createManualResource,
  filterResourceSuggestions,
  inferManualResourceType,
  matchExactResource,
  resourceKey,
} from './resource-filter'

function buildLargeCatalog(dataclassCount: number, attrs: number, methods: number) {
  const resources: CatalogResourceOption[] = [
    { applyTo: 'ds', type: 'datastore', label: 'ds' },
  ]
  for (let i = 0; i < dataclassCount; i++) {
    const name = `Class${String(i).padStart(3, '0')}`
    resources.push({ applyTo: name, type: 'dataclass', label: name })
    for (let a = 0; a < attrs; a++) {
      const applyTo = `${name}.attr${a}`
      resources.push({ applyTo, type: 'attribute', label: applyTo })
    }
    for (let m = 0; m < methods; m++) {
      const applyTo = `${name}.method${m}`
      resources.push({
        applyTo,
        type: m % 2 === 0 ? 'dataclassMethod' : 'entityMethod',
        label: applyTo,
      })
    }
  }
  return resources
}

describe('filterResourceSuggestions', () => {
  const small: CatalogResourceOption[] = [
    { applyTo: 'ds', type: 'datastore', label: 'ds' },
    { applyTo: 'Agency', type: 'dataclass', label: 'Agency' },
    { applyTo: 'Agency.name', type: 'attribute', label: 'Agency.name' },
    { applyTo: 'Agency.ID', type: 'attribute', label: 'Agency.ID' },
    { applyTo: 'Employee', type: 'dataclass', label: 'Employee' },
    { applyTo: 'Employee.firstname', type: 'attribute', label: 'Employee.firstname' },
  ]

  test('empty query returns only top-level resources', () => {
    const result = filterResourceSuggestions(small, '')
    expect(result.every((r) => ['datastore', 'dataclass', 'singleton'].includes(r.type))).toBe(
      true
    )
    expect(result.some((r) => r.applyTo === 'Agency.name')).toBe(false)
    expect(result.map((r) => r.applyTo).sort()).toEqual(['Agency', 'Employee', 'ds'])
  })

  test('Class. scopes to members', () => {
    const result = filterResourceSuggestions(small, 'Agency.')
    expect(result.every((r) => r.applyTo === 'Agency' || r.applyTo.startsWith('Agency.'))).toBe(
      true
    )
    expect(result.some((r) => r.applyTo === 'Employee.firstname')).toBe(false)
  })

  test('excludes already assigned keys', () => {
    const exclude = new Set([resourceKey('attribute', 'Agency.name')])
    const result = filterResourceSuggestions(small, 'Agency.', { excludeKeys: exclude })
    expect(result.some((r) => r.applyTo === 'Agency.name')).toBe(false)
    expect(result.some((r) => r.applyTo === 'Agency.ID')).toBe(true)
  })

  test('matchExactResource', () => {
    expect(matchExactResource(small, 'Agency')?.type).toBe('dataclass')
    expect(matchExactResource(small, 'missing')).toBeNull()
  })

  test('inferManualResourceType and createManualResource', () => {
    expect(inferManualResourceType('ds')).toBe('datastore')
    expect(inferManualResourceType('ds.foo')).toBe('dsMethod')
    expect(inferManualResourceType('Agency')).toBe('dataclass')
    expect(inferManualResourceType('Agency.name')).toBe('attribute')
    expect(createManualResource('Agency.name')?.type).toBe('attribute')
    expect(createManualResource('Agency.name', 'entityMethod')?.type).toBe('entityMethod')
    expect(createManualResource('  ')).toBeNull()
  })

  test('caps results on a large catalog', () => {
    const large = buildLargeCatalog(200, 120, 50)
    expect(large.length).toBeGreaterThan(30_000)
    const started = performance.now()
    const empty = filterResourceSuggestions(large, '', { limit: 80 })
    const scoped = filterResourceSuggestions(large, 'Class010.', { limit: 80 })
    const search = filterResourceSuggestions(large, 'attr12', { limit: 80 })
    const elapsed = performance.now() - started
    expect(empty.length).toBeLessThanOrEqual(80)
    expect(empty.every((r) => r.type === 'dataclass' || r.type === 'datastore')).toBe(true)
    expect(scoped.length).toBeLessThanOrEqual(80)
    expect(scoped.every((r) => r.applyTo.startsWith('Class010'))).toBe(true)
    expect(search.length).toBeLessThanOrEqual(80)
    expect(elapsed).toBeLessThan(200)
  })
})
