import type { EditorTab } from '../workbench/workbench-store'

export const MAX_EDITOR_GROUPS = 4

export interface EditorGroup {
  id: string
  tabs: EditorTab[]
  activeTabUri: string | null
  tabActivationOrder: string[]
}

let groupSeq = 0

export function createEditorGroup(
  partial?: Partial<Pick<EditorGroup, 'tabs' | 'activeTabUri' | 'tabActivationOrder'>> & {
    id?: string
  }
): EditorGroup {
  groupSeq += 1
  const tabs = partial?.tabs ?? []
  const activeTabUri = partial?.activeTabUri ?? tabs[0]?.uri.path ?? null
  return {
    id: partial?.id ?? `eg-${groupSeq}`,
    tabs,
    activeTabUri,
    tabActivationOrder:
      partial?.tabActivationOrder ??
      (activeTabUri
        ? [activeTabUri, ...tabs.map((t) => t.uri.path).filter((p) => p !== activeTabUri)]
        : []),
  }
}

export function equalGroupSizes(count: number): number[] {
  if (count <= 0) return []
  const size = 1 / count
  return Array.from({ length: count }, () => size)
}

export function normalizeGroupSizes(sizes: number[], count: number): number[] {
  if (count <= 0) return []
  if (sizes.length !== count) return equalGroupSizes(count)
  const sum = sizes.reduce((a, b) => a + b, 0)
  if (sum <= 0) return equalGroupSizes(count)
  return sizes.map((size) => size / sum)
}

/** Resize group at `index` by `deltaRatio` (fraction of total), clamping min width. */
export function resizeGroupSizes(
  sizes: number[],
  index: number,
  deltaRatio: number,
  minRatio = 0.12
): number[] {
  if (index < 0 || index >= sizes.length - 1) return sizes
  const next = [...sizes]
  const left = next[index]!
  const right = next[index + 1]!
  let newLeft = left + deltaRatio
  let newRight = right - deltaRatio
  if (newLeft < minRatio) {
    newRight -= minRatio - newLeft
    newLeft = minRatio
  }
  if (newRight < minRatio) {
    newLeft -= minRatio - newRight
    newRight = minRatio
  }
  if (newLeft < minRatio || newRight < minRatio) return sizes
  next[index] = newLeft
  next[index + 1] = newRight
  return next
}

export function findGroup(groups: EditorGroup[], groupId: string): EditorGroup | undefined {
  return groups.find((group) => group.id === groupId)
}

export function mapGroup(
  groups: EditorGroup[],
  groupId: string,
  mapper: (group: EditorGroup) => EditorGroup
): EditorGroup[] {
  return groups.map((group) => (group.id === groupId ? mapper(group) : group))
}

export function replaceGroup(
  groups: EditorGroup[],
  groupId: string,
  nextGroup: EditorGroup
): EditorGroup[] {
  return mapGroup(groups, groupId, () => nextGroup)
}

export function updateTabsInAllGroups(
  groups: EditorGroup[],
  path: string,
  updater: (tab: EditorTab) => EditorTab
): EditorGroup[] {
  return groups.map((group) => ({
    ...group,
    tabs: group.tabs.map((tab) => (tab.uri.path === path ? updater(tab) : tab)),
  }))
}

export function collectUniqueTabs(groups: EditorGroup[]): EditorTab[] {
  const seen = new Set<string>()
  const tabs: EditorTab[] = []
  for (const group of groups) {
    for (const tab of group.tabs) {
      if (seen.has(tab.uri.path)) continue
      seen.add(tab.uri.path)
      tabs.push(tab)
    }
  }
  return tabs
}

export function viewStateKey(groupId: string, path: string): string {
  return `${groupId}::${path}`
}
