import type { EditorTab } from '../workbench/workbench-store'

export function tabKey(tab: EditorTab): string {
  return tab.uri.path
}

export function countPinnedTabs(tabs: EditorTab[]): number {
  return tabs.filter((tab) => tab.isPinned).length
}

export function updateTabActivationOrder(order: string[], activePath: string): string[] {
  return [activePath, ...order.filter((path) => path !== activePath)]
}

/**
 * Insert a tab to the right of the active tab.
 * Unpinned tabs stay after the pinned section; pinned tabs stay within it.
 */
export function insertTabBesideActive(
  tabs: EditorTab[],
  tab: EditorTab,
  activeTabUri: string | null
): EditorTab[] {
  const pinnedCount = countPinnedTabs(tabs)
  let insertAt = tabs.length

  if (activeTabUri) {
    const activeIndex = tabs.findIndex((item) => item.uri.path === activeTabUri)
    if (activeIndex >= 0) insertAt = activeIndex + 1
  }

  if (tab.isPinned) {
    insertAt = Math.min(insertAt, pinnedCount)
  } else {
    insertAt = Math.max(insertAt, pinnedCount)
  }

  return [...tabs.slice(0, insertAt), tab, ...tabs.slice(insertAt)]
}

/**
 * Open a preview tab: replace the group's existing preview, or insert beside active.
 * Returns the path that was replaced (caller may drop it from MRU), if any.
 */
export function openPreviewTabInList(
  tabs: EditorTab[],
  tab: EditorTab,
  activeTabUri: string | null
): { tabs: EditorTab[]; replacedPath: string | null } {
  const previewIndex = tabs.findIndex((item) => item.isPreview)
  if (previewIndex < 0) {
    return {
      tabs: insertTabBesideActive(tabs, { ...tab, isPreview: true }, activeTabUri),
      replacedPath: null,
    }
  }

  const previous = tabs[previewIndex]
  const next = tabs.slice()
  next[previewIndex] = { ...tab, isPreview: true, isPinned: false }
  return {
    tabs: next,
    replacedPath: previous && previous.uri.path !== tab.uri.path ? previous.uri.path : null,
  }
}

export function confirmPreviewTabInList(tabs: EditorTab[], path: string): EditorTab[] {
  return tabs.map((tab) =>
    tab.uri.path === path && tab.isPreview ? { ...tab, isPreview: false } : tab
  )
}

export function resolveActiveTabAfterClose(options: {
  activeTabUri: string | null
  closedPath: string
  closedIndex: number
  remainingTabs: EditorTab[]
  tabActivationOrder: string[]
}): string | null {
  const { activeTabUri, closedPath, closedIndex, remainingTabs, tabActivationOrder } = options
  if (remainingTabs.length === 0) return null
  if (activeTabUri !== closedPath) return activeTabUri

  const remainingPaths = new Set(remainingTabs.map(tabKey))
  const mruPath = tabActivationOrder.find((path) => path !== closedPath && remainingPaths.has(path))
  if (mruPath) return mruPath
  if (closedIndex >= remainingTabs.length) {
    const last = remainingTabs[remainingTabs.length - 1]
    return last ? tabKey(last) : null
  }
  const next = remainingTabs[closedIndex]
  return next ? tabKey(next) : null
}

export function resolveActiveTabAfterBulkClose(options: {
  activeTabUri: string | null
  remainingTabs: EditorTab[]
  fallbackPath?: string | null
}): string | null {
  const { activeTabUri, remainingTabs, fallbackPath = null } = options
  if (remainingTabs.length === 0) return null
  if (activeTabUri && remainingTabs.some((tab) => tabKey(tab) === activeTabUri)) {
    return activeTabUri
  }
  if (fallbackPath && remainingTabs.some((tab) => tabKey(tab) === fallbackPath)) {
    return fallbackPath
  }
  const first = remainingTabs[0]
  return first ? tabKey(first) : null
}

export function pinTabAtIndex(tabs: EditorTab[], tabIndex: number): EditorTab[] {
  const tab = tabs[tabIndex]
  if (!tab || tab.isPinned) return tabs

  const pinnedTab: EditorTab = { ...tab, isPinned: true, isPreview: false }
  const otherTabs = tabs.filter((_, index) => index !== tabIndex)
  const pinnedCount = countPinnedTabs(otherTabs)
  return [...otherTabs.slice(0, pinnedCount), pinnedTab, ...otherTabs.slice(pinnedCount)]
}

export function unpinTabAtIndex(tabs: EditorTab[], tabIndex: number): EditorTab[] {
  const tab = tabs[tabIndex]
  if (!tab?.isPinned) return tabs

  const unpinnedTab: EditorTab = { ...tab, isPinned: false }
  const otherTabs = tabs.filter((_, index) => index !== tabIndex)
  const pinnedCount = countPinnedTabs(otherTabs)
  return [...otherTabs.slice(0, pinnedCount), unpinnedTab, ...otherTabs.slice(pinnedCount)]
}

export function moveTabInList(
  tabs: EditorTab[],
  fromIndex: number,
  toIndex: number
): EditorTab[] | null {
  if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0) return null
  if (fromIndex >= tabs.length || toIndex > tabs.length) return null

  const tab = tabs[fromIndex]
  if (!tab) return null

  const pinnedCount = countPinnedTabs(tabs)
  if (tab.isPinned && toIndex >= pinnedCount) return null
  if (!tab.isPinned && toIndex < pinnedCount) return null

  const nextTabs = [...tabs]
  nextTabs.splice(fromIndex, 1)
  const adjustedToIndex = toIndex > fromIndex ? toIndex - 1 : toIndex
  nextTabs.splice(adjustedToIndex, 0, tab)
  return nextTabs
}
