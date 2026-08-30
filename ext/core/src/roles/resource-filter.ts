import type { CatalogResourceOption } from '../catalog/project-catalog'
import type { PermissionType } from './document'

export type ResourceSuggestion = CatalogResourceOption & {
  /** Stable key: `${type}:${applyTo}` */
  key: string
}

const TOP_LEVEL_TYPES = new Set<PermissionType>(['datastore', 'dataclass', 'singleton'])

const MANUAL_TYPES: PermissionType[] = [
  'datastore',
  'dataclass',
  'attribute',
  'method',
  'dsMethod',
  'dataclassMethod',
  'entityMethod',
  'entityselMethod',
  'singleton',
  'singletonMethod',
]

export function resourceKey(type: PermissionType, applyTo: string): string {
  return `${type}:${applyTo}`
}

export function toResourceSuggestion(option: CatalogResourceOption): ResourceSuggestion {
  return { ...option, key: resourceKey(option.type, option.applyTo) }
}

export function manualResourceTypes(): readonly PermissionType[] {
  return MANUAL_TYPES
}

/**
 * Infer a permission type for a manually typed resource name when the catalog
 * has no exact match (same heuristics as common ORDA permission paths).
 */
export function inferManualResourceType(applyTo: string): PermissionType {
  const name = applyTo.trim()
  if (!name) return 'dataclass'
  if (name === 'ds') return 'datastore'
  if (name.startsWith('ds.')) return 'dsMethod'
  if (!name.includes('.')) return 'dataclass'
  // Class.member — attribute is the common privilege target; user can change type.
  return 'attribute'
}

export function createManualResource(
  applyTo: string,
  type?: PermissionType
): CatalogResourceOption | null {
  const trimmed = applyTo.trim()
  if (!trimmed) return null
  const resolved = type ?? inferManualResourceType(trimmed)
  return { applyTo: trimmed, type: resolved, label: trimmed }
}

/**
 * Ranked / scoped resource filter for large catalogs.
 *
 * - Empty query → top-level only (ds / dataclass / singleton), not every attribute.
 * - Query with `.` → scope to that parent’s members (e.g. `Agency.` / `Agency.name`).
 * - Otherwise → scored substring match, prefer top-level + prefix matches.
 * - Always capped (`limit`) so UI never mounts tens of thousands of rows.
 */
export function filterResourceSuggestions(
  resources: readonly CatalogResourceOption[],
  query: string,
  options?: {
    excludeKeys?: ReadonlySet<string>
    limit?: number
  }
): ResourceSuggestion[] {
  const limit = options?.limit ?? 80
  const exclude = options?.excludeKeys
  const q = query.trim().toLowerCase()

  const available: ResourceSuggestion[] = []
  for (const resource of resources) {
    const key = resourceKey(resource.type, resource.applyTo)
    if (exclude?.has(key)) continue
    available.push({ ...resource, key })
  }

  if (!q) {
    const top: ResourceSuggestion[] = []
    for (const resource of available) {
      if (!TOP_LEVEL_TYPES.has(resource.type)) continue
      top.push(resource)
      if (top.length >= limit) break
    }
    return top
  }

  const dot = q.indexOf('.')
  if (dot >= 0) {
    const parent = q.slice(0, dot)
    const member = q.slice(dot + 1)
    const scoped: Array<{ item: ResourceSuggestion; score: number }> = []
    for (const resource of available) {
      const apply = resource.applyTo.toLowerCase()
      if (TOP_LEVEL_TYPES.has(resource.type)) {
        if (!apply.startsWith(parent)) continue
        const score = apply === parent ? 100 : apply.startsWith(parent) ? 70 : 0
        if (score > 0 && !member) scoped.push({ item: resource, score })
        continue
      }
      const sep = apply.indexOf('.')
      if (sep < 0) continue
      const applyParent = apply.slice(0, sep)
      if (applyParent !== parent && !applyParent.startsWith(parent)) continue
      const applyMember = apply.slice(sep + 1)
      let score = 0
      if (!member) score = applyParent === parent ? 90 : 50
      else if (applyMember === member) score = 100
      else if (applyMember.startsWith(member)) score = 80
      else if (applyMember.includes(member) || apply.includes(q)) score = 40
      else continue
      if (applyParent === parent) score += 10
      scoped.push({ item: resource, score })
    }
    scoped.sort((a, b) => b.score - a.score || a.item.applyTo.localeCompare(b.item.applyTo))
    return scoped.slice(0, limit).map((entry) => entry.item)
  }

  const scored: Array<{ item: ResourceSuggestion; score: number }> = []
  for (const resource of available) {
    const apply = resource.applyTo.toLowerCase()
    const label = resource.label.toLowerCase()
    let score = 0
    if (apply === q || label === q) score = 100
    else if (apply.startsWith(q) || label.startsWith(q)) score = 80
    else if (apply.includes(q) || label.includes(q)) score = 40
    else continue
    if (TOP_LEVEL_TYPES.has(resource.type)) score += 8
    // Prefer shorter applyTo (dataclass over deep paths) when tied-ish
    score -= Math.min(10, Math.floor(apply.length / 20))
    scored.push({ item: resource, score })
  }
  scored.sort((a, b) => b.score - a.score || a.item.applyTo.localeCompare(b.item.applyTo))
  return scored.slice(0, limit).map((entry) => entry.item)
}

/** Resolve a typed query to an exact catalog resource (for Add without picking). */
export function matchExactResource(
  resources: readonly CatalogResourceOption[],
  query: string,
  excludeKeys?: ReadonlySet<string>
): ResourceSuggestion | null {
  const q = query.trim().toLowerCase()
  if (!q) return null
  for (const resource of resources) {
    const key = resourceKey(resource.type, resource.applyTo)
    if (excludeKeys?.has(key)) continue
    if (resource.applyTo.toLowerCase() === q || resource.label.toLowerCase() === q) {
      return toResourceSuggestion(resource)
    }
  }
  return null
}
