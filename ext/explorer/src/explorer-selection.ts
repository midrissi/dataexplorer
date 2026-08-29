import type { ExplorerFlatRow } from './flatten-explorer-rows'

export type ExplorerSelectionItem = {
  path: string
  kind: 'file' | 'directory'
}

export type ExplorerMultiSelection = {
  items: ExplorerSelectionItem[]
  /** Primary item for Enter / F2 / create-parent / paste target. */
  primaryPath: string | null
  /** Flat visible-row index for Shift+click range. */
  anchorIndex: number | null
}

export const EMPTY_EXPLORER_SELECTION: ExplorerMultiSelection = {
  items: [],
  primaryPath: null,
  anchorIndex: null,
}

export function selectionHas(selection: ExplorerMultiSelection, path: string): boolean {
  return selection.items.some((item) => item.path === path)
}

export function primarySelectionItem(
  selection: ExplorerMultiSelection
): ExplorerSelectionItem | null {
  if (selection.primaryPath) {
    const primary = selection.items.find((item) => item.path === selection.primaryPath)
    if (primary) return primary
  }
  return selection.items[0] ?? null
}

export function replaceExplorerSelection(
  item: ExplorerSelectionItem,
  anchorIndex: number | null
): ExplorerMultiSelection {
  return {
    items: [item],
    primaryPath: item.path,
    anchorIndex,
  }
}

export function toggleExplorerSelection(
  selection: ExplorerMultiSelection,
  item: ExplorerSelectionItem,
  flatIndex: number
): ExplorerMultiSelection {
  if (selectionHas(selection, item.path)) {
    const items = selection.items.filter((entry) => entry.path !== item.path)
    const primaryPath =
      selection.primaryPath === item.path
        ? (items[items.length - 1]?.path ?? null)
        : selection.primaryPath
    return {
      items,
      primaryPath,
      anchorIndex: flatIndex,
    }
  }
  return {
    items: [...selection.items, item],
    primaryPath: item.path,
    anchorIndex: flatIndex,
  }
}

/** Contiguous visible node rows between two flat indices (inclusive). */
export function rangeExplorerSelection(
  flatRows: readonly ExplorerFlatRow[],
  fromIndex: number,
  toIndex: number,
  primary: ExplorerSelectionItem
): ExplorerMultiSelection {
  if (fromIndex < 0 || toIndex < 0) {
    return replaceExplorerSelection(primary, toIndex >= 0 ? toIndex : null)
  }
  const start = Math.min(fromIndex, toIndex)
  const end = Math.max(fromIndex, toIndex)
  const items: ExplorerSelectionItem[] = []
  for (let i = start; i <= end; i++) {
    const row = flatRows[i]
    if (row?.type !== 'node') continue
    items.push({
      path: row.node.path,
      kind: row.node.kind === 'directory' ? 'directory' : 'file',
    })
  }

  return {
    items: items.length > 0 ? items : [primary],
    primaryPath: primary.path,
    anchorIndex: fromIndex,
  }
}

/** Drop nested paths when an ancestor is also selected (VS Code move semantics). */
export function topLevelExplorerPaths(paths: readonly string[]): string[] {
  const unique = [...new Set(paths)]
  return unique.filter(
    (path) => !unique.some((other) => other !== path && path.startsWith(`${other}/`))
  )
}

export function pruneExplorerSelection(
  selection: ExplorerMultiSelection,
  pathStillVisible: (path: string) => boolean
): ExplorerMultiSelection {
  const items = selection.items.filter((item) => pathStillVisible(item.path))
  if (items.length === 0) return EMPTY_EXPLORER_SELECTION
  const primaryPath = items.some((item) => item.path === selection.primaryPath)
    ? selection.primaryPath
    : items[0]?.path
  return { items, primaryPath, anchorIndex: selection.anchorIndex }
}
