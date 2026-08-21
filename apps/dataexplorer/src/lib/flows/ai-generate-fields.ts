import type { EntityIoAttribute } from '~/lib/entity-io'
import { buildAnonymizeFieldPlan, listAnonymizeMappableAttributes } from '~/lib/entity-io'

/** Storage FKs like `ID_agency` — skip for random generate (not meaningful faker ints). */
export function isLikelyForeignKeyAttr(attr: {
  name: string
  type?: string
  kind?: string
}): boolean {
  if (attr.kind === 'relatedEntity' || attr.kind === 'relatedEntities') return true
  const type = (attr.type ?? '').toLowerCase()
  if (!['long', 'long64', 'word', 'byte', 'number', 'uuid', 'string'].includes(type)) {
    return false
  }
  const name = attr.name
  return /^ID_/i.test(name) || /_ID$/i.test(name) || /^id[A-Z]/.test(name)
}

type RelationAttr = {
  name: string
  kind?: string
  type?: string
  foreignKey?: string
}

/**
 * When a create body already references `{{item…}}` (for-loop), ensure each
 * relatedEntity foreign key (e.g. User.ID_employee) is set to `{{item.__KEY}}`.
 */
export function fillCreateForeignKeysFromItem(
  fields: Record<string, unknown> | undefined,
  attrs: RelationAttr[]
): { fields: Record<string, unknown>; filled: string[] } {
  const next: Record<string, unknown> = { ...(fields ?? {}) }
  const filled: string[] = []
  const usesItem = Object.values(next).some(
    (v) => typeof v === 'string' && /\{\{\s*\$?item[\s.}]/.test(v)
  )
  if (!usesItem) return { fields: next, filled }

  for (const attr of attrs) {
    if (attr.kind !== 'relatedEntity') continue
    const fk = attr.foreignKey?.trim()
    if (!fk) continue
    const existing = next[fk]
    if (typeof existing === 'string' && existing.trim()) continue
    if (existing != null && typeof existing !== 'string') continue
    next[fk] = '{{item.__KEY}}'
    filled.push(fk)
  }
  return { fields: next, filled }
}

/**
 * For `generate` nodes: ensure every writable storage attribute has a field template.
 * Does not overwrite keys the model already set.
 */
export function fillGenerateFieldsFromCatalog(
  fields: Record<string, unknown> | undefined,
  attrs: EntityIoAttribute[],
  primaryKey?: string
): { fields: Record<string, unknown>; filled: string[] } {
  const next: Record<string, unknown> = { ...(fields ?? {}) }
  const filled: string[] = []
  const mappable = listAnonymizeMappableAttributes(attrs, primaryKey).filter(
    (a) => !isLikelyForeignKeyAttr(a)
  )

  for (const attr of mappable) {
    if (Object.hasOwn(next, attr.name)) continue
    // Empty string / null means "unset" — still fill.
    const existing = next[attr.name]
    if (typeof existing === 'string' && existing.trim()) continue
    if (existing != null && typeof existing !== 'string') continue

    const plan = buildAnonymizeFieldPlan(attr)
    if (plan.mode !== 'faker' || !plan.fakerKey) continue
    next[attr.name] = plan.fakerKey
    filled.push(attr.name)
  }

  return { fields: next, filled }
}
