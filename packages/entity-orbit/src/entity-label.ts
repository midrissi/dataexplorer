const LABEL_CANDIDATES = [
  'name',
  'Name',
  'title',
  'Title',
  'label',
  'Label',
  'fullName',
  'FullName',
  'displayName',
  'DisplayName',
  'email',
  'Email',
] as const

function firstNonEmptyString(
  entity: Record<string, unknown>,
  keys: readonly string[]
): string | null {
  for (const key of keys) {
    const value = entity[key]
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return null
}

export function entityKeyOf(entity: Record<string, unknown>): string {
  const key = entity.__KEY ?? entity.id
  if (key == null) return ''
  return String(key)
}

export function entityLabel(
  entity: Record<string, unknown>,
  identifyingNames: readonly string[] = []
): string {
  const fromIdentifying = firstNonEmptyString(entity, identifyingNames)
  if (fromIdentifying) return fromIdentifying
  const fromCandidates = firstNonEmptyString(entity, LABEL_CANDIDATES)
  if (fromCandidates) return fromCandidates
  return entityKeyOf(entity)
}
