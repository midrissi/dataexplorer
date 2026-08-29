import { describe, expect, test } from 'bun:test'
import {
  GUEST,
  parseRolesJson,
  rolesToApi,
  sanitizeRoles,
  serializeRoles,
} from './roles-document'

describe('roles-document', () => {
  test('empty document includes guest in memory only', () => {
    const data = sanitizeRoles({})
    const guest = Object.values(data.privileges).find((p) => p.privilege === GUEST)
    expect(guest).toBeTruthy()
    const api = rolesToApi(data)
    expect(api.privileges?.some((p) => p.privilege === GUEST)).toBe(false)
  })

  test('round-trip privileges, roles, permissions', () => {
    const raw = {
      forceLogin: true,
      restrictedByDefault: true,
      privileges: [
        { id: 'p1', privilege: 'admin', includes: ['readOnly'] },
        { id: 'p2', privilege: 'readOnly', includes: [] },
      ],
      roles: [{ id: 'r1', role: 'Administrator', privileges: ['admin'] }],
      permissions: {
        allowed: [
          {
            applyTo: 'ds',
            type: 'datastore' as const,
            read: ['admin'],
            create: ['admin'],
          },
          {
            applyTo: 'Employee.name',
            type: 'attribute' as const,
            read: ['readOnly'],
          },
        ],
      },
    }
    const sanitized = sanitizeRoles(raw)
    expect(Object.keys(sanitized.privileges).length).toBeGreaterThanOrEqual(3)
    const admin = Object.values(sanitized.privileges).find((p) => p.privilege === 'admin')
    expect(admin?.resources.some((r) => r.resource === 'ds')).toBe(true)
    const api = rolesToApi(sanitized)
    expect(api.forceLogin).toBe(true)
    expect(api.roles?.[0]?.privileges).toContain('admin')
    expect(api.privileges?.find((p) => p.privilege === 'admin')?.includes).toContain(
      'readOnly'
    )
    const ds = api.permissions?.allowed?.find((p) => p.applyTo === 'ds')
    expect(ds?.read).toContain('admin')
  })

  test('parseRolesJson invalid', () => {
    expect(parseRolesJson('not-json').ok).toBe(false)
    expect(parseRolesJson('[]').ok).toBe(false)
  })

  test('serialize pretty prints', () => {
    const json = serializeRoles(sanitizeRoles({ privileges: [], roles: [] }))
    expect(json.endsWith('\n')).toBe(true)
    expect(JSON.parse(json).privileges).toEqual([])
  })
})
