import { describe, expect, it } from 'bun:test'
import type { EntityIoAttribute } from '~/lib/entity-io'
import { fillGenerateFieldsFromCatalog, isLikelyForeignKeyAttr } from './ai-generate-fields'

const employeeAttrs: EntityIoAttribute[] = [
  { name: 'ID', type: 'long', kind: 'storage', autosequence: true },
  { name: 'firstname', type: 'string', kind: 'storage' },
  { name: 'lastname', type: 'string', kind: 'storage' },
  { name: 'mail', type: 'string', kind: 'storage' },
  { name: 'phone', type: 'string', kind: 'storage' },
  { name: 'ID_agency', type: 'long', kind: 'storage' },
  { name: 'photo', type: 'image', kind: 'storage' },
  { name: 'birthdate', type: 'date', kind: 'storage' },
]

describe('fillGenerateFieldsFromCatalog', () => {
  it('fills missing photo and birthdate without overwriting existing fields', () => {
    const result = fillGenerateFieldsFromCatalog(
      {
        firstname: '{{$faker.person.firstName}}',
        mail: '{{$faker.internet.email}}',
      },
      employeeAttrs,
      'ID'
    )
    expect(result.fields.firstname).toBe('{{$faker.person.firstName}}')
    expect(result.fields.mail).toBe('{{$faker.internet.email}}')
    expect(String(result.fields.photo)).toContain('$faker.image')
    expect(String(result.fields.birthdate)).toMatch(/\$faker\.date\.(birthdate|past)/)
    expect(result.fields.lastname).toBeTruthy()
    expect(result.fields.phone).toBeTruthy()
    expect(result.fields.ID_agency).toBeUndefined()
    expect(result.fields.ID).toBeUndefined()
    expect(result.filled).toContain('photo')
    expect(result.filled).toContain('birthdate')
  })
})

describe('isLikelyForeignKeyAttr', () => {
  it('detects ID_agency style FKs', () => {
    expect(isLikelyForeignKeyAttr({ name: 'ID_agency', type: 'long' })).toBe(true)
    expect(isLikelyForeignKeyAttr({ name: 'firstname', type: 'string' })).toBe(false)
  })
})
