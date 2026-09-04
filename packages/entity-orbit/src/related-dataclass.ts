const SELECTION_SUFFIX = 'Selection'

export function relatedDataclassName(type: string | undefined): string {
  const trimmed = type?.trim() ?? ''
  if (!trimmed) return ''
  if (trimmed.endsWith(SELECTION_SUFFIX) && trimmed.length > SELECTION_SUFFIX.length) {
    return trimmed.slice(0, -SELECTION_SUFFIX.length)
  }
  return trimmed
}

export function relationKindFromSchema(
  attr: Pick<{ kind?: string; behavior?: string }, 'kind' | 'behavior'>
): 'relatedEntity' | 'relatedEntities' | null {
  if (attr.kind === 'relatedEntities' || attr.behavior === 'relatedEntities') {
    return 'relatedEntities'
  }
  if (attr.kind === 'relatedEntity' || attr.behavior === 'relatedEntity') {
    return 'relatedEntity'
  }
  return null
}
