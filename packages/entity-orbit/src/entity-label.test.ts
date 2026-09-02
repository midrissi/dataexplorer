import { describe, expect, it } from 'bun:test'
import { entityKeyOf, entityLabel } from './entity-label'

describe('entityLabel', () => {
  it('prefers identifying attributes then common name fields', () => {
    expect(entityLabel({ __KEY: '1', code: 'C-9', name: 'Ada' }, ['code'])).toBe('C-9')
    expect(entityLabel({ __KEY: '1', name: 'Ada' })).toBe('Ada')
  })

  it('falls back to __KEY', () => {
    expect(entityLabel({ __KEY: '42' })).toBe('42')
    expect(entityKeyOf({ id: '9' })).toBe('9')
  })
})
