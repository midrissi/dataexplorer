/** Roles / privileges document model (4D ORDA roles.json). */

export type PermissionAction = 'read' | 'create' | 'update' | 'drop' | 'execute' | 'promote'

export type PermissionType =
  | 'dataclass'
  | 'method'
  | 'attribute'
  | 'datastore'
  | 'singleton'
  | 'singletonMethod'
  | 'dsMethod'
  | 'dataclassMethod'
  | 'entityMethod'
  | 'entityselMethod'

export type RawPrivilege = {
  id?: string
  privilege: string
  includes?: string[]
}

export type RawRole = {
  id?: string
  role: string
  privileges?: string[]
}

export type RawPermission = {
  applyTo: string
  type: PermissionType
  subType?: PermissionType
  read?: string[]
  create?: string[]
  update?: string[]
  drop?: string[]
  execute?: string[]
  promote?: string[]
}

export type RawRolesData = {
  privileges?: RawPrivilege[]
  roles?: RawRole[]
  permissions?: { allowed?: RawPermission[] }
  forceLogin?: boolean
  restrictedByDefault?: boolean
}

export type ResourcePermission = {
  name: PermissionAction
  checked: boolean
  /** Privilege ids granting this action via includes (display-only). */
  from?: string[]
}

export type PrivilegeResource = {
  resource: string
  type: PermissionType
  permissions: ResourcePermission[]
  /** Catalog liveness (display-only). */
  exists?: boolean
}

export type SanitizedPrivilege = {
  id: string
  privilege: string
  includes: string[]
  parents: string[]
  resources: PrivilegeResource[]
}

export type SanitizedRole = {
  id: string
  role: string
  privileges: string[]
}

export type SanitizedRoles = {
  forceLogin: boolean
  restrictedByDefault: boolean
  privileges: Record<string, SanitizedPrivilege>
  roles: Record<string, SanitizedRole>
}

export type ParseRolesResult = { ok: true; data: SanitizedRoles } | { ok: false; error: string }

export const GUEST = 'guest'

export const PERMISSION_ACTIONS: {
  key: PermissionAction
  canApplyTo: PermissionType[]
}[] = [
  {
    key: 'read',
    canApplyTo: ['datastore', 'dataclass', 'attribute'],
  },
  {
    key: 'create',
    canApplyTo: ['datastore', 'dataclass', 'attribute'],
  },
  {
    key: 'update',
    canApplyTo: ['datastore', 'dataclass', 'attribute'],
  },
  {
    key: 'drop',
    canApplyTo: ['datastore', 'dataclass', 'attribute'],
  },
  {
    key: 'execute',
    canApplyTo: [
      'datastore',
      'dataclass',
      'method',
      'dsMethod',
      'dataclassMethod',
      'entityMethod',
      'entityselMethod',
      'singleton',
      'singletonMethod',
    ],
  },
  {
    key: 'promote',
    canApplyTo: [
      'method',
      'dsMethod',
      'dataclassMethod',
      'entityMethod',
      'entityselMethod',
      'singletonMethod',
    ],
  },
]

const ALL_TYPES = new Set<PermissionType>([
  'dataclass',
  'method',
  'attribute',
  'datastore',
  'singleton',
  'singletonMethod',
  'dsMethod',
  'dataclassMethod',
  'entityMethod',
  'entityselMethod',
])

let idSeq = 0

export function newId(prefix = 'id'): string {
  idSeq += 1
  return `${prefix}-${Date.now()}-${idSeq}`
}

function uniquePush<T>(arr: T[], ...items: T[]): T[] {
  return Array.from(new Set([...arr, ...items]))
}

function mapType(type: PermissionType): PermissionType {
  if (
    type === 'dsMethod' ||
    type === 'entityMethod' ||
    type === 'dataclassMethod' ||
    type === 'entityselMethod'
  ) {
    return 'method'
  }
  return type
}

function actionsForType(type: PermissionType): ResourcePermission[] {
  return PERMISSION_ACTIONS.filter(({ canApplyTo }) => canApplyTo.includes(type)).map(
    ({ key }) => ({ name: key, checked: false })
  )
}

function sanitizePrivileges(data: RawPrivilege[]): Record<string, SanitizedPrivilege> {
  const result: Record<string, SanitizedPrivilege> = {}
  const byName = new Map<string, string>()

  for (const item of data) {
    const id = item.id || newId('priv')
    result[id] = {
      id,
      privilege: item.privilege,
      includes: uniquePush(item.includes || []),
      parents: [],
      resources: [],
    }
    byName.set(item.privilege, id)
  }

  for (const [key, val] of Object.entries(result)) {
    const includes = val.includes.map((name) => byName.get(name) ?? '').filter(Boolean)
    result[key] = { ...val, includes }
  }

  // Break include cycles (keep DAG edges; drop back-edges only).
  const visiting = new Set<string>()
  const done = new Set<string>()
  const dfs = (id: string) => {
    const item = result[id]
    if (!item || done.has(id)) return
    if (visiting.has(id)) return
    visiting.add(id)
    item.includes = item.includes.filter((childId) => {
      if (!result[childId]) return false
      if (visiting.has(childId)) return false
      dfs(childId)
      return true
    })
    visiting.delete(id)
    done.add(id)
  }
  for (const id of Object.keys(result)) {
    dfs(id)
  }

  for (const item of Object.values(result)) {
    item.parents = []
  }
  for (const item of Object.values(result)) {
    for (const childId of item.includes) {
      if (result[childId]) {
        result[childId].parents = uniquePush(result[childId].parents, item.id)
      }
    }
  }

  const guest = Object.values(result).find((p) => p.privilege === GUEST)
  if (guest) return result

  const id = newId('priv')
  return {
    [id]: {
      id,
      privilege: GUEST,
      includes: [],
      parents: [],
      resources: [],
    },
    ...result,
  }
}

function applyPermissions(
  allowed: RawPermission[],
  dict: Record<string, SanitizedPrivilege>
): Record<string, SanitizedPrivilege> {
  const next: Record<string, SanitizedPrivilege> = {}
  for (const [id, priv] of Object.entries(dict)) {
    next[id] = { ...priv, resources: [] }
  }
  const byName = Object.fromEntries(Object.values(next).map((p) => [p.privilege, p.id])) as Record<
    string,
    string
  >

  for (const item of allowed) {
    if (!ALL_TYPES.has(item.type)) continue
    for (const action of PERMISSION_ACTIONS.map((a) => a.key)) {
      const list = item[action]
      if (!list) continue
      const names = Array.isArray(list) ? list : [String(list)]
      for (const privName of names) {
        const privId = byName[privName]
        if (!privId || !next[privId]) continue
        let resource = next[privId].resources.find(
          (r) => r.resource === item.applyTo && r.type === item.type
        )
        if (!resource) {
          resource = {
            resource: item.applyTo,
            type: item.type,
            permissions: actionsForType(item.type),
          }
          next[privId].resources.push(resource)
        }
        resource.permissions = resource.permissions.map((perm) =>
          perm.name === action ? { ...perm, checked: true } : perm
        )
      }
    }
  }

  return next
}

export function sanitizeRoles(data: RawRolesData): SanitizedRoles {
  const privileges = applyPermissions(
    data.permissions?.allowed ?? [],
    sanitizePrivileges(data.privileges ?? [])
  )
  const roles: Record<string, SanitizedRole> = {}
  for (const role of data.roles ?? []) {
    const id = role.id || newId('role')
    roles[id] = {
      id,
      role: role.role,
      privileges: uniquePush(role.privileges ?? [])
        .map((name) => Object.values(privileges).find((p) => p.privilege === name)?.id)
        .filter((id): id is string => Boolean(id)),
    }
  }
  return {
    forceLogin: Boolean(data.forceLogin),
    restrictedByDefault: Boolean(data.restrictedByDefault),
    privileges,
    roles,
  }
}

export function rolesToApi(data: SanitizedRoles): RawRolesData {
  const leafs = Object.values(data.privileges)
    .filter((p) => p.includes.length === 0)
    .map((p) => p.id)

  const sortedIds = [
    ...leafs,
    ...leafs.flatMap((id) => {
      const walk = (current: string, acc: string[] = []): string[] => {
        const parents = data.privileges[current]?.parents ?? []
        for (const p of parents) {
          if (!acc.includes(p)) {
            acc.push(p)
            walk(p, acc)
          }
        }
        return acc
      }
      return walk(id).reverse()
    }),
  ].filter((id, index, arr) => arr.indexOf(id) === index)

  const allowed: RawPermission[] = []
  for (const priv of Object.values(data.privileges)) {
    for (const resource of priv.resources) {
      let found = allowed.find(
        (p) => p.applyTo === resource.resource && p.type === mapType(resource.type)
      )
      if (!found) {
        found = {
          applyTo: resource.resource,
          type: mapType(resource.type),
        }
        allowed.push(found)
      }
      for (const perm of resource.permissions) {
        if (!perm.checked) continue
        const list = found[perm.name] ?? []
        found[perm.name] = uniquePush(list, priv.privilege)
      }
    }
  }

  return {
    forceLogin: data.forceLogin,
    restrictedByDefault: data.restrictedByDefault,
    permissions: { allowed },
    privileges: sortedIds
      .map((id) => data.privileges[id])
      .filter((p): p is SanitizedPrivilege => Boolean(p) && p.privilege !== GUEST)
      .map((p) => ({
        id: p.id,
        privilege: p.privilege,
        includes: p.includes
          .map((id) => data.privileges[id]?.privilege)
          .filter((name): name is string => Boolean(name)),
      })),
    roles: Object.values(data.roles).map((role) => ({
      id: role.id,
      role: role.role,
      privileges: role.privileges
        .map((id) => data.privileges[id]?.privilege)
        .filter((name): name is string => Boolean(name)),
    })),
  }
}

export function parseRolesJson(content: string): ParseRolesResult {
  const trimmed = content.trim()
  if (!trimmed) {
    return { ok: true, data: sanitizeRoles({}) }
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(trimmed)
  } catch {
    return { ok: false, error: 'Invalid JSON' }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'roles.json must be a JSON object' }
  }
  try {
    return { ok: true, data: sanitizeRoles(parsed as RawRolesData) }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Invalid roles data',
    }
  }
}

export function serializeRoles(data: SanitizedRoles): string {
  return `${JSON.stringify(rolesToApi(data), null, 2)}\n`
}

export function allowedIncludes(
  privilegeId: string,
  dict: Record<string, SanitizedPrivilege>
): string[] {
  const item = dict[privilegeId]
  if (!item) return []
  const exclude = new Set([privilegeId, ...item.parents, ...item.includes])
  // Also exclude ancestors via parents walk
  const walkParents = (id: string) => {
    for (const p of dict[id]?.parents ?? []) {
      if (!exclude.has(p)) {
        exclude.add(p)
        walkParents(p)
      }
    }
  }
  walkParents(privilegeId)
  return Object.keys(dict).filter((id) => !exclude.has(id))
}

export function validateName(name: string): boolean {
  return /^[\p{L}_][\p{L}\p{N}_]*$/u.test(name) && name.length <= 255
}

export function emptyRoles(): SanitizedRoles {
  return sanitizeRoles({})
}
