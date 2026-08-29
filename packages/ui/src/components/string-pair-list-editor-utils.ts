export interface StringPair {
  key: string
  value: string
}

/** Split a `pattern=languageId` line on the first `=`. */
export function parseAssociationLine(line: string): StringPair | null {
  const trimmed = line.trim()
  if (!trimmed) return null
  const separator = trimmed.indexOf('=')
  if (separator < 0) {
    return { key: trimmed, value: '' }
  }
  return {
    key: trimmed.slice(0, separator).trim(),
    value: trimmed.slice(separator + 1).trim(),
  }
}

/** Format a pair as `key=value` when both sides are non-empty; otherwise `''`. */
export function formatAssociationLine(pair: StringPair): string {
  const key = pair.key.trim()
  const value = pair.value.trim()
  if (!key || !value) return ''
  return `${key}=${value}`
}

/** Convert stored association lines into editable pairs. */
export function pairsFromAssociationLines(lines: readonly string[]): StringPair[] {
  const pairs: StringPair[] = []
  for (const line of lines) {
    const pair = parseAssociationLine(line)
    if (pair) pairs.push(pair)
  }
  return pairs
}

/** Serialize pairs to `pattern=languageId` lines, skipping incomplete entries. */
export function associationLinesFromPairs(pairs: readonly StringPair[]): string[] {
  const lines: string[] = []
  for (const pair of pairs) {
    const line = formatAssociationLine(pair)
    if (line) lines.push(line)
  }
  return lines
}

/** Update a single pair; empty fields are kept so the row stays editable. */
export function updateStringPair(
  pairs: readonly StringPair[],
  index: number,
  patch: Partial<StringPair>
): StringPair[] {
  if (index < 0 || index >= pairs.length) return [...pairs]
  const next = [...pairs]
  next[index] = { ...next[index], ...patch }
  return next
}

/** Remove a pair by index. */
export function removeStringPair(pairs: readonly StringPair[], index: number): StringPair[] {
  if (index < 0 || index >= pairs.length) return [...pairs]
  return pairs.filter((_, i) => i !== index)
}

/** Drop rows where both key and value are blank (e.g. after blur). */
export function compactStringPairs(pairs: readonly StringPair[]): StringPair[] {
  return pairs.filter((pair) => pair.key.trim() || pair.value.trim())
}

/** Append a draft when both sides have content; otherwise leave the list unchanged. */
export function commitStringPairDraft(
  pairs: readonly StringPair[],
  draft: StringPair
): StringPair[] | null {
  const key = draft.key.trim()
  const value = draft.value.trim()
  if (!key || !value) return null
  return [...pairs, { key, value }]
}
