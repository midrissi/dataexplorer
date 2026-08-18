export type CookieEntry = { id: string; key: string; value: string }

/** Merge incoming session cookies into wizard cookie rows (replace by name). */
export function mergeCookieEntries(
  existing: CookieEntry[],
  incoming: Record<string, string>
): CookieEntry[] {
  const next = existing.map((entry) => ({ ...entry }))
  for (const [key, value] of Object.entries(incoming)) {
    if (!key) continue
    const found = next.find((entry) => entry.key === key)
    if (found) {
      found.value = value
      continue
    }
    next.push({
      id: crypto.randomUUID(),
      key,
      value,
    })
  }
  return next
}
