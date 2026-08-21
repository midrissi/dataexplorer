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
