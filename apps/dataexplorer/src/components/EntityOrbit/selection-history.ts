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
