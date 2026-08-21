import { describe, expect, it } from 'bun:test'
import { resolvePurgeDataClasses, resolvePurgeMode } from './purge-config'

describe('purge-config', () => {
  it('prefers dataClasses over legacy dataClass', () => {
    expect(
      resolvePurgeDataClasses({ dataClass: 'Agency', dataClasses: ['Customer', 'Employee'] })
    ).toEqual(['Customer', 'Employee'])
  })

  it('falls back to legacy dataClass', () => {
    expect(resolvePurgeDataClasses({ dataClass: 'Agency' })).toEqual(['Agency'])
  })

  it('infers mode from legacy fields', () => {
    expect(resolvePurgeMode({ filter: 'x = 1' })).toBe('query')
    expect(resolvePurgeMode({ entitySetId: 'abc' })).toBe('entitySet')
    expect(resolvePurgeMode({})).toBe('all')
  })

  it('respects explicit mode', () => {
    expect(resolvePurgeMode({ mode: 'all', filter: 'x = 1' })).toBe('all')
    expect(resolvePurgeMode({ mode: 'query', entitySetId: 'abc' })).toBe('query')
  })
})
