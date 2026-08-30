import type { ProjectCatalog } from '../catalog/project-catalog'
import {
  GUEST,
  PERMISSION_ACTIONS,
  type PermissionAction,
  type PermissionType,
  type PrivilegeResource,
  type ResourcePermission,
  type SanitizedPrivilege,
  type SanitizedRoles,
} from './document'
import { resourceKey } from './resource-filter'

export type PrivilegeDict = Record<string, SanitizedPrivilege>

export type DisplayPermission = ResourcePermission & {
  from: string[]
}

export type DisplayResource = Omit<PrivilegeResource, 'permissions'> & {
  permissions: DisplayPermission[]
  exists?: boolean
}

export type ComputedPermission = {
  value: boolean
  inherited: boolean
  from: string[]
  explicitly: boolean
}

export type ComputedPermissions = Record<PermissionAction, ComputedPermission>

function uniquePush<T>(arr: T[], ...items: T[]): T[] {
  return Array.from(new Set([...arr, ...items]))
}

function cloneResources(resources: PrivilegeResource[]): DisplayResource[] {
  return resources.map((resource) => ({
    ...resource,
    permissions: resource.permissions.map((perm) => ({
      ...perm,
      checked: Boolean(perm.checked),
      from: [...(perm.from ?? [])],
    })),
  }))
}

/** Transitive includes (children) of a privilege. */
export function privilegeChildren(id: string, dict: PrivilegeDict): string[] {
  const item = dict[id]
  if (!item) return []
  let result: string[] = []
  for (const key of item.includes) {
    result = uniquePush(result, ...privilegeChildren(key, dict), key)
  }
  return result
}

/**
 * Merge own resources with checked permissions inherited from includes (+ guest).
 * Display-only: local `checked` stays false for inherited-only grants; `from` lists privilege ids.
 */
export function getInheritedResources(id: string, dict: PrivilegeDict): DisplayResource[] {
  const privilege = dict[id]
  if (!privilege) return []

  const guestId = Object.values(dict).find((priv) => priv.privilege === GUEST)?.id
  const childrenIds =
    guestId && guestId !== id
      ? uniquePush(privilegeChildren(id, dict), guestId)
      : privilegeChildren(id, dict)

  const result = cloneResources(privilege.resources)

  for (const childId of childrenIds) {
    const child = dict[childId]
    if (!child) continue

    for (const resource of child.resources) {
      const checked = resource.permissions.filter((perm) => perm.checked && perm.name !== 'promote')
      if (checked.length === 0) continue

      const found = result.find(
        (item) => item.type === resource.type && item.resource === resource.resource
      )

      if (!found) {
        result.push({
          ...resource,
          permissions: resource.permissions.map((perm) => ({
            ...perm,
            from: perm.checked ? [childId] : [],
            checked: false,
          })),
        })
        continue
      }

      found.permissions = found.permissions.map((perm) => {
        const childPerm = resource.permissions.find((p) => p.name === perm.name)
        let from = [...perm.from]
        if (childPerm?.checked && !from.includes(childId)) {
          from = [...from, childId]
        }
        return { ...perm, from, checked: perm.checked }
      })
    }
  }

  return result
}

/** Clear configured (local) resources; keep rows that only exist via inheritance display. */
export function resetResources(id: string, dict: PrivilegeDict): PrivilegeDict {
  const privilege = dict[id]
  if (!privilege) return dict

  return {
    ...dict,
    [id]: {
      ...privilege,
      resources: privilege.resources
        .filter((resource) => resource.permissions.some((item) => (item.from?.length ?? 0) > 0))
        .map((item) => ({
          ...item,
          permissions: item.permissions.map((perm) => ({ ...perm, checked: false })),
        })),
    },
  }
}

export function removePermission(
  id: string,
  target: { applyTo: string; type: PermissionType },
  dict: PrivilegeDict
): PrivilegeDict {
  const privilege = dict[id]
  if (!privilege) return dict
  return {
    ...dict,
    [id]: {
      ...privilege,
      resources: privilege.resources.filter(
        (resource) => !(resource.resource === target.applyTo && resource.type === target.type)
      ),
    },
  }
}

/** Remove matching resources from every privilege (e.g. non-existing cleanup). */
export function removeResourcesEverywhere(
  targets: ReadonlyArray<{ applyTo: string; type: PermissionType }>,
  dict: PrivilegeDict
): PrivilegeDict {
  if (targets.length === 0) return dict
  const next: PrivilegeDict = {}
  for (const [id, privilege] of Object.entries(dict)) {
    next[id] = {
      ...privilege,
      resources: privilege.resources.filter(
        (resource) =>
          !targets.some(
            (target) => target.applyTo === resource.resource && target.type === resource.type
          )
      ),
    }
  }
  return next
}

export function catalogIsUsable(catalog: ProjectCatalog): boolean {
  return catalog.resources.length > 1 || catalog.classes.length > 0
}

export function resourceExistsInCatalog(
  resource: { resource: string; type: PermissionType },
  catalog: ProjectCatalog
): boolean {
  const exact = catalog.resources.some(
    (item) => item.applyTo === resource.resource && item.type === resource.type
  )
  if (exact) return true
  // Tolerate method subtype drift vs catalog typing.
  return catalog.resources.some((item) => item.applyTo === resource.resource)
}

export function markResourcesExist(
  resources: DisplayResource[],
  catalog: ProjectCatalog
): DisplayResource[] {
  if (!catalogIsUsable(catalog)) {
    return resources.map((resource) => ({ ...resource, exists: undefined }))
  }
  return resources.map((resource) => ({
    ...resource,
    exists: resourceExistsInCatalog(resource, catalog),
  }))
}

export function privilegeHasMissingResources(
  privilege: SanitizedPrivilege,
  catalog: ProjectCatalog
): boolean {
  if (!catalogIsUsable(catalog)) return false
  return privilege.resources.some((resource) => !resourceExistsInCatalog(resource, catalog))
}

export function collectMissingResources(
  dict: PrivilegeDict,
  catalog: ProjectCatalog
): Array<{ applyTo: string; type: PermissionType }> {
  if (!catalogIsUsable(catalog)) return []
  const seen = new Set<string>()
  const out: Array<{ applyTo: string; type: PermissionType }> = []
  for (const privilege of Object.values(dict)) {
    for (const resource of privilege.resources) {
      if (resourceExistsInCatalog(resource, catalog)) continue
      const key = resourceKey(resource.type, resource.resource)
      if (seen.has(key)) continue
      seen.add(key)
      out.push({ applyTo: resource.resource, type: resource.type })
    }
  }
  return out
}

/** Toggle a permission on the stored privilege (adds the resource row if needed). */
export function toggleStoredPermission(
  id: string,
  resource: DisplayResource,
  action: PermissionAction,
  checked: boolean,
  dict: PrivilegeDict
): PrivilegeDict {
  const privilege = dict[id]
  if (!privilege) return dict

  const found = privilege.resources.find(
    (item) => item.type === resource.type && item.resource === resource.resource
  )

  if (found) {
    return {
      ...dict,
      [id]: {
        ...privilege,
        resources: privilege.resources.map((item) => {
          if (item.type !== resource.type || item.resource !== resource.resource) {
            return item
          }
          return {
            ...item,
            permissions: item.permissions.map((perm) =>
              perm.name === action ? { ...perm, checked, from: [] } : perm
            ),
          }
        }),
      },
    }
  }

  const permissions: ResourcePermission[] = PERMISSION_ACTIONS.filter(({ canApplyTo }) =>
    canApplyTo.includes(resource.type)
  ).map(({ key }) => ({
    name: key,
    checked: key === action ? checked : false,
  }))

  return {
    ...dict,
    [id]: {
      ...privilege,
      resources: [
        ...privilege.resources,
        {
          resource: resource.resource,
          type: resource.type,
          permissions,
        },
      ],
    },
  }
}

function initialComputed(isRestricted: boolean): ComputedPermission {
  return {
    value: !isRestricted,
    inherited: false,
    from: [],
    explicitly: false,
  }
}

function emptyComputed(isRestricted: boolean): ComputedPermissions {
  return {
    read: initialComputed(isRestricted),
    create: initialComputed(isRestricted),
    update: initialComputed(isRestricted),
    drop: initialComputed(isRestricted),
    execute: initialComputed(isRestricted),
    promote: initialComputed(isRestricted),
  }
}

/**
 * Effective permissions for a catalog resource under a role
 * (mirrors Qodly `getPermissionsOfPrivs`).
 */
export function getPermissionsOfPrivs(
  applyTo: string,
  type: PermissionType,
  otherPrivs: PrivilegeDict,
  rolePrivs: PrivilegeDict,
  isRestricted = false
): ComputedPermissions {
  const parent = type === 'dataclass' ? 'ds' : applyTo.split('.')[0]
  const allPrivs = { ...otherPrivs, ...rolePrivs }
  const permissionsResult = emptyComputed(isRestricted)

  const checkForInheritance = (privIds: string[]) => {
    for (const privId of privIds) {
      const priv = allPrivs[privId]
      if (!priv) continue

      for (const resource of priv.resources) {
        if (resource.resource !== applyTo && resource.resource !== parent) continue
        const included = getPermissionsOfPrivs(
          applyTo,
          type,
          otherPrivs,
          { [privId]: priv },
          isRestricted
        )
        for (const action of resource.permissions) {
          const slot = permissionsResult[action.name]
          if (slot.explicitly) continue
          if (action.checked && !slot.from.includes(priv.privilege)) {
            slot.from.push(priv.privilege)
          }
          slot.inherited =
            slot.inherited || included[action.name].value || included[action.name].inherited
        }
      }

      if (priv.includes.length > 0) {
        checkForInheritance(priv.includes)
      }
    }
  }

  for (const priv of Object.values(rolePrivs)) {
    for (const resource of priv.resources) {
      if (resource.resource !== applyTo) continue
      for (const permission of resource.permissions) {
        if (!permission.checked) continue
        permissionsResult[permission.name].explicitly = true
        if (isRestricted) {
          permissionsResult[permission.name].value = true
        }
      }
    }
    if (priv.includes.length > 0 || priv.privilege === GUEST) {
      checkForInheritance(priv.includes)
    }
  }

  for (const priv of Object.values(otherPrivs)) {
    for (const resource of priv.resources) {
      if (resource.resource !== applyTo) continue
      for (const permission of resource.permissions) {
        if (!permission.checked) continue
        if (priv.privilege === GUEST) {
          permissionsResult[permission.name].explicitly = true
          if (isRestricted) {
            permissionsResult[permission.name].value = true
          }
          continue
        }
        if (permissionsResult[permission.name].explicitly) continue
        permissionsResult[permission.name].value = isRestricted
      }
    }
  }

  const shouldCheckParent = isRestricted
    ? Object.entries(permissionsResult).some(
        ([key, action]) => key !== 'promote' && !action.value && !action.explicitly
      )
    : Object.entries(permissionsResult).some(
        ([key, action]) => key !== 'promote' && action.value && !action.explicitly
      )

  if (shouldCheckParent && type !== 'datastore' && type !== 'singleton') {
    const parentType: PermissionType =
      type === 'dataclass' ? 'datastore' : type === 'singletonMethod' ? 'singleton' : 'dataclass'

    const fromParent = getPermissionsOfPrivs(
      parent,
      parentType,
      otherPrivs,
      rolePrivs,
      isRestricted
    )

    const finalResult = (key: PermissionAction): ComputedPermission => {
      let checked = permissionsResult[key].value
      if (isRestricted) {
        if (!permissionsResult[key].value && !permissionsResult[key].explicitly) {
          checked = fromParent[key].value
        }
      } else if (permissionsResult[key].value && !permissionsResult[key].explicitly) {
        checked = fromParent[key].value
      }
      return {
        value: checked,
        inherited: permissionsResult[key].inherited || fromParent[key].inherited,
        from:
          permissionsResult[key].from.length > 0
            ? permissionsResult[key].from
            : fromParent[key].from,
        explicitly: permissionsResult[key].explicitly,
      }
    }

    return {
      read: finalResult('read'),
      create: finalResult('create'),
      update: finalResult('update'),
      drop: finalResult('drop'),
      execute: finalResult('execute'),
      promote: finalResult('promote'),
    }
  }

  return permissionsResult
}

export function roleEffectivePrivilegeSets(
  rolePrivilegeIds: readonly string[],
  dict: PrivilegeDict,
  restrictedByDefault: boolean
): { rolePrivs: PrivilegeDict; otherPrivs: PrivilegeDict } {
  const rolePrivs: PrivilegeDict = {}
  for (const id of rolePrivilegeIds) {
    if (dict[id]) rolePrivs[id] = dict[id]
  }

  const guest = Object.values(dict).find((priv) => priv.privilege === GUEST)
  const otherPrivs: PrivilegeDict = {}

  if (restrictedByDefault) {
    if (guest) otherPrivs[guest.id] = guest
  } else {
    for (const priv of Object.values(dict)) {
      if (rolePrivilegeIds.includes(priv.id) && priv.privilege !== GUEST) continue
      otherPrivs[priv.id] = priv
    }
  }

  return { rolePrivs, otherPrivs }
}

export function withPrivileges(data: SanitizedRoles, privileges: PrivilegeDict): SanitizedRoles {
  return { ...data, privileges }
}

export function isInheritedOnlyRow(resource: DisplayResource): boolean {
  return (
    resource.permissions.every((perm) => !perm.checked) &&
    resource.permissions.some((perm) => perm.from.length > 0)
  )
}

export function canRemoveResource(resource: DisplayResource): boolean {
  return !resource.permissions.some((perm) => perm.from.length > 0)
}
