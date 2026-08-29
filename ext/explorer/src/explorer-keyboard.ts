import type { ProjectTreeNode } from '@4d/ide-extension-api'
import type { ExplorerSelectionItem } from './explorer-selection'
import type { ExplorerFlatRow } from './flatten-explorer-rows'

export type ExplorerNavDirection = -1 | 1

/** Flat indices of visible tree node rows (skips inline create rows). */
export function listExplorerNodeIndices(rows: readonly ExplorerFlatRow[]): number[] {
  const indices: number[] = []
  for (let i = 0; i < rows.length; i++) {
    if (rows[i]?.type === 'node') indices.push(i)
  }
  return indices
}

export function explorerNodeAt(
  rows: readonly ExplorerFlatRow[],
  index: number | null | undefined
): ProjectTreeNode | null {
  if (index == null || index < 0) return null
  const row = rows[index]
  return row?.type === 'node' ? row.node : null
}

export function selectionItemFromNode(node: ProjectTreeNode): ExplorerSelectionItem {
  return {
    path: node.path,
    kind: node.kind === 'directory' ? 'directory' : 'file',
  }
}

/** Next/previous node row from `fromIndex` (exclusive). */
export function findAdjacentNodeIndex(
  rows: readonly ExplorerFlatRow[],
  fromIndex: number | null,
  direction: ExplorerNavDirection
): number | null {
  if (rows.length === 0) return null
  const start = fromIndex == null ? (direction > 0 ? -1 : rows.length) : fromIndex
  let i = start + direction
  while (i >= 0 && i < rows.length) {
    if (rows[i]?.type === 'node') return i
    i += direction
  }
  return null
}

export function findFirstNodeIndex(rows: readonly ExplorerFlatRow[]): number | null {
  return findAdjacentNodeIndex(rows, null, 1)
}

export function findLastNodeIndex(rows: readonly ExplorerFlatRow[]): number | null {
  return findAdjacentNodeIndex(rows, null, -1)
}

/** Jump by `steps` node rows (PageUp/PageDown). */
export function findNodeIndexBySteps(
  rows: readonly ExplorerFlatRow[],
  fromIndex: number | null,
  steps: number
): number | null {
  if (steps === 0) {
    return fromIndex != null && rows[fromIndex]?.type === 'node' ? fromIndex : null
  }
  const direction: ExplorerNavDirection = steps > 0 ? 1 : -1
  let current = fromIndex
  const count = Math.abs(steps)
  for (let n = 0; n < count; n++) {
    const next = findAdjacentNodeIndex(rows, current, direction)
    if (next == null) break
    current = next
  }
  return current
}

/**
 * Clamp / repair a focus index after the visible row list changes
 * (expand/collapse, filter, create row insert).
 */
export function reconcileExplorerFocusIndex(
  rows: readonly ExplorerFlatRow[],
  focusIndex: number | null,
  preferredPath?: string | null
): number | null {
  if (rows.length === 0) return null
  if (preferredPath) {
    const byPath = rows.findIndex((row) => row.type === 'node' && row.node.path === preferredPath)
    if (byPath >= 0) return byPath
  }
  if (focusIndex == null) return findFirstNodeIndex(rows)
  if (focusIndex >= 0 && focusIndex < rows.length && rows[focusIndex]?.type === 'node') {
    return focusIndex
  }
  return (
    findAdjacentNodeIndex(rows, focusIndex, 1) ??
    findAdjacentNodeIndex(rows, focusIndex, -1) ??
    findFirstNodeIndex(rows)
  )
}

/** Parent directory row index for the node at `index`, or null. */
export function findParentNodeIndex(
  rows: readonly ExplorerFlatRow[],
  index: number
): number | null {
  const row = rows[index]
  if (row?.type !== 'node') return null
  const depth = row.depth
  if (depth <= 0) return null
  for (let i = index - 1; i >= 0; i--) {
    const prev = rows[i]
    if (prev?.type === 'node' && prev.depth === depth - 1) return i
  }
  return null
}

/** First child node index when the directory at `index` is expanded. */
export function findFirstChildNodeIndex(
  rows: readonly ExplorerFlatRow[],
  index: number
): number | null {
  const row = rows[index]
  if (row?.type !== 'node' || row.node.kind !== 'directory') return null
  const next = rows[index + 1]
  if (next?.type === 'node' && next.depth === row.depth + 1) return index + 1
  if (next?.type === 'create' && next.depth === row.depth + 1) {
    const afterCreate = rows[index + 2]
    if (afterCreate?.type === 'node' && afterCreate.depth === row.depth + 1) return index + 2
  }
  return null
}

export type ExplorerTypeaheadMatch = {
  index: number
  query: string
}

export const EXPLORER_TYPEAHEAD_RESET_MS = 600

/**
 * Incremental typeahead: match visible row labels (case-insensitive prefix).
 * Continues from the row after `fromIndex`, wrapping around.
 */
export function matchExplorerTypeahead(
  rows: readonly ExplorerFlatRow[],
  fromIndex: number | null,
  previousQuery: string,
  previousAt: number,
  key: string,
  now: number,
  getLabel: (node: ProjectTreeNode) => string
): ExplorerTypeaheadMatch | null {
  if (key.length !== 1 || key === ' ') return null
  if (!/^[\p{L}\p{N}._-]$/u.test(key)) return null

  const lower = key.toLowerCase()
  const expired = now - previousAt > EXPLORER_TYPEAHEAD_RESET_MS
  const sameCharRepeat = !expired && previousQuery.length === 1 && previousQuery === lower
  const query = expired || sameCharRepeat ? lower : `${previousQuery}${lower}`

  const indices = listExplorerNodeIndices(rows)
  if (indices.length === 0) return null

  const at = fromIndex == null ? -1 : indices.indexOf(fromIndex)
  // Same-letter repeat always advances; multi-char search also starts after current.
  const startPos = at < 0 ? 0 : (at + 1) % indices.length

  for (let offset = 0; offset < indices.length; offset++) {
    const idx = indices[(startPos + offset) % indices.length]
    if (idx == null) continue
    const row = rows[idx]
    if (row?.type !== 'node') continue
    if (getLabel(row.node).toLowerCase().startsWith(query)) {
      return { index: idx, query }
    }
  }

  // Multi-char miss: fall back to matching the new character alone from next row
  if (query.length > 1) {
    for (let offset = 0; offset < indices.length; offset++) {
      const idx = indices[(startPos + offset) % indices.length]
      if (idx == null) continue
      const row = rows[idx]
      if (row?.type !== 'node') continue
      if (getLabel(row.node).toLowerCase().startsWith(lower)) {
        return { index: idx, query: lower }
      }
    }
  }

  return null
}
