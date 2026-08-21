import { describe, expect, it } from 'bun:test'
import type { EntityIoAttribute } from '~/lib/entity-io'
import {
  fillCreateForeignKeysFromItem,
  fillGenerateFieldsFromCatalog,
  isLikelyForeignKeyAttr,
} from './ai-generate-fields'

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

const userAttrs = [
  { name: 'ID', type: 'long', kind: 'storage', autosequence: true },
  { name: 'ID_employee', type: 'long', kind: 'storage' },
  { name: 'mail', type: 'string', kind: 'storage' },
  { name: 'login', type: 'string', kind: 'storage' },
  {
    name: 'employee',
    type: 'Employee',
    kind: 'relatedEntity',
    foreignKey: 'ID_employee',
  },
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

describe('fillCreateForeignKeysFromItem', () => {
  it('sets ID_employee from relatedEntity when fields already use item', () => {
    const result = fillCreateForeignKeysFromItem({ mail: '{{item.mail}}' }, userAttrs)
    expect(result.fields.ID_employee).toBe('{{item.__KEY}}')
    expect(result.fields.mail).toBe('{{item.mail}}')
    expect(result.filled).toEqual(['ID_employee'])
  })

  it('does not invent FKs when fields do not reference item', () => {
    const result = fillCreateForeignKeysFromItem(
      { mail: '{{$faker.internet.email}}' },
      userAttrs
    )
    expect(result.fields.ID_employee).toBeUndefined()
    expect(result.filled).toEqual([])
  })

  it('does not overwrite an existing FK template', () => {
    const result = fillCreateForeignKeysFromItem(
      { mail: '{{item.mail}}', ID_employee: '{{item.ID}}' },
      userAttrs
    )
    expect(result.fields.ID_employee).toBe('{{item.ID}}')
    expect(result.filled).toEqual([])
  })
})

describe('isLikelyForeignKeyAttr', () => {
  it('detects ID_agency style FKs', () => {
    expect(isLikelyForeignKeyAttr({ name: 'ID_agency', type: 'long' })).toBe(true)
    expect(isLikelyForeignKeyAttr({ name: 'firstname', type: 'string' })).toBe(false)
  })
})
