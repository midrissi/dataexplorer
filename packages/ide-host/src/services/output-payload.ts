const MAX_TREE_NODES = 250

export function isOutputTreeTooLarge(value: unknown): boolean {
  return countTreeNodes(value) > MAX_TREE_NODES
}

function countTreeNodes(value: unknown, ancestors = new Set<object>()): number {
  let count = 1
  if (value === null || typeof value !== 'object') return count
  if (ancestors.has(value)) return count

  const next = new Set(ancestors)
  next.add(value)

  if (Array.isArray(value)) {
    for (const item of value) {
      count += countTreeNodes(item, next)
      if (count > MAX_TREE_NODES) return count
    }
    return count
  }

  for (const key of Object.keys(value as object)) {
    count += countTreeNodes((value as Record<string, unknown>)[key], next)
    if (count > MAX_TREE_NODES) return count
  }
  return count
}

export function parseJsonPayload(raw: string): unknown | undefined {
  const trimmed = raw.trim()
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) return undefined
  try {
    return JSON.parse(trimmed) as unknown
  } catch {
    return undefined
  }
}
