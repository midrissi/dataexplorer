export type SelectionHistoryEntry = {
  selectedId: string
  orbitCenterId: string
}

export type SelectionHistoryState = {
  entries: SelectionHistoryEntry[]
  index: number
}

export const EMPTY_SELECTION_HISTORY: SelectionHistoryState = {
  entries: [],
  index: -1,
}

function sameEntry(a: SelectionHistoryEntry | null | undefined, b: SelectionHistoryEntry): boolean {
  return Boolean(a && a.selectedId === b.selectedId && a.orbitCenterId === b.orbitCenterId)
}

export function pushSelectionHistory(
  prev: SelectionHistoryState,
  entry: SelectionHistoryEntry
): SelectionHistoryState {
  if (!entry.selectedId || !entry.orbitCenterId) return prev
  const current = prev.index >= 0 ? prev.entries[prev.index] : null
  if (sameEntry(current, entry)) return prev
  const entries = [...prev.entries.slice(0, prev.index + 1), entry]
  return { entries, index: entries.length - 1 }
}

export function stepSelectionHistory(
  prev: SelectionHistoryState,
  direction: -1 | 1
): { next: SelectionHistoryState; target: SelectionHistoryEntry | null } {
  const index = prev.index + direction
  if (index < 0 || index >= prev.entries.length) {
    return { next: prev, target: null }
  }
  return {
    next: { ...prev, index },
    target: prev.entries[index] ?? null,
  }
}

/** Sanitize persisted history JSON into a usable stack (or empty). */
export function normalizeSelectionHistory(raw: unknown): SelectionHistoryState {
  if (!raw || typeof raw !== 'object') return EMPTY_SELECTION_HISTORY
  const obj = raw as { entries?: unknown; index?: unknown }
  if (!Array.isArray(obj.entries)) return EMPTY_SELECTION_HISTORY
  const entries: SelectionHistoryEntry[] = []
  for (const item of obj.entries) {
    if (!item || typeof item !== 'object') continue
    const e = item as { selectedId?: unknown; orbitCenterId?: unknown }
    if (typeof e.selectedId !== 'string' || !e.selectedId) continue
    if (typeof e.orbitCenterId !== 'string' || !e.orbitCenterId) continue
    entries.push({ selectedId: e.selectedId, orbitCenterId: e.orbitCenterId })
  }
  if (entries.length === 0) return EMPTY_SELECTION_HISTORY
  const index =
    typeof obj.index === 'number' && Number.isFinite(obj.index)
      ? Math.min(entries.length - 1, Math.max(0, Math.trunc(obj.index)))
      : entries.length - 1
  return { entries, index }
}
