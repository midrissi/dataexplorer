/** Split clipboard / multi-line text into trimmed non-empty list items. */
export function splitStringListLines(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
}

/**
 * Replace the item at `index` with one or more pasted lines.
 * Extra lines are inserted after the replaced index.
 */
export function applyPasteAtIndex(
  items: readonly string[],
  index: number,
  pasted: string
): string[] {
  const lines = splitStringListLines(pasted)
  if (lines.length === 0) return [...items]
  const next = [...items]
  next.splice(index, 1, ...lines)
  return next
}

/** Update a single list entry; empty string is kept so the row stays editable. */
export function updateStringListItem(
  items: readonly string[],
  index: number,
  value: string
): string[] {
  if (index < 0 || index >= items.length) return [...items]
  const next = [...items]
  next[index] = value
  return next
}

/** Remove an entry by index. */
export function removeStringListItem(items: readonly string[], index: number): string[] {
  if (index < 0 || index >= items.length) return [...items]
  return items.filter((_, i) => i !== index)
}

/** Drop blank entries (e.g. after blur). */
export function compactStringList(items: readonly string[]): string[] {
  return items.map((item) => item.trim()).filter(Boolean)
}

/** Append a draft when it has content; otherwise leave the list unchanged. */
export function commitStringListDraft(items: readonly string[], draft: string): string[] | null {
  const trimmed = draft.trim()
  if (!trimmed) return null
  return [...items, trimmed]
}
