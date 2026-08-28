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

export function insertTabAfterPinned(tabs: EditorTab[], tab: EditorTab): EditorTab[] {
  const pinnedCount = countPinnedTabs(tabs)
  return [...tabs.slice(0, pinnedCount), tab, ...tabs.slice(pinnedCount)]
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

  const pinnedTab: EditorTab = { ...tab, isPinned: true }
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
