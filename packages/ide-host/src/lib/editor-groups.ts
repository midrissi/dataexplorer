import type { EditorTab } from '../workbench/workbench-store'

export const MAX_EDITOR_GROUPS = 9

export interface EditorGroup {
  id: string
  tabs: EditorTab[]
  activeTabUri: string | null
  tabActivationOrder: string[]
}

/** `horizontal` = side-by-side columns; `vertical` = stacked rows. */
export type EditorSplitDirection = 'horizontal' | 'vertical'
export type EditorSplitSide = 'left' | 'right' | 'top' | 'bottom'

export type EditorLayoutNode =
  | { type: 'leaf'; groupId: string }
  | {
      type: 'branch'
      id: string
      direction: EditorSplitDirection
      children: EditorLayoutNode[]
      sizes: number[]
    }

let groupSeq = 0
let splitSeq = 0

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

export function leafLayout(groupId: string): EditorLayoutNode {
  return { type: 'leaf', groupId }
}

export function layoutFromGroupIds(groupIds: string[]): EditorLayoutNode {
  if (groupIds.length === 0) return leafLayout('eg-main')
  const [onlyId] = groupIds
  if (groupIds.length === 1 && onlyId !== undefined) return leafLayout(onlyId)
  splitSeq += 1
  return {
    type: 'branch',
    id: `split-root-${splitSeq}`,
    direction: 'horizontal',
    children: groupIds.map((id) => leafLayout(id)),
    sizes: equalGroupSizes(groupIds.length),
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

const SPLIT_HANDLE_PX = 1

/** Grid track list: `minmax(0, size fr)` panes with a fixed sash between them. */
export function splitGridTracks(sizes: number[], handlePx = SPLIT_HANDLE_PX): string {
  const parts: string[] = []
  for (let i = 0; i < sizes.length; i++) {
    if (i > 0) parts.push(`${handlePx}px`)
    parts.push(`minmax(0, ${sizes[i] ?? 1}fr)`)
  }
  return parts.join(' ')
}

/** Resize child at `index` vs `index+1` within a branch. */
export function resizeGroupSizes(
  sizes: number[],
  index: number,
  deltaRatio: number,
  minRatio = 0.12
): number[] {
  if (index < 0 || index >= sizes.length - 1) return sizes
  const next = [...sizes]
  const left = next[index]
  const right = next[index + 1]
  if (left === undefined || right === undefined) return sizes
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

function sideDirection(side: EditorSplitSide): EditorSplitDirection {
  return side === 'left' || side === 'right' ? 'horizontal' : 'vertical'
}

function sidePutsNewFirst(side: EditorSplitSide): boolean {
  return side === 'left' || side === 'top'
}

/** Collapse single-child branches. */
export function coerceLayout(node: EditorLayoutNode): EditorLayoutNode {
  if (node.type === 'leaf') return node
  const children = node.children.map(coerceLayout)
  if (children.length === 0) return leafLayout('eg-main')
  const [onlyChild] = children
  if (children.length === 1 && onlyChild) return onlyChild
  return {
    ...node,
    children,
    sizes: normalizeGroupSizes(node.sizes, children.length),
  }
}

/**
 * Split the leaf `targetGroupId` so `newGroupId` appears on `side`.
 * Orthogonal splits nest; same-direction splits insert a sibling when possible.
 */
export function splitLayoutAtGroup(
  root: EditorLayoutNode,
  targetGroupId: string,
  newGroupId: string,
  side: EditorSplitSide
): EditorLayoutNode {
  const direction = sideDirection(side)
  const newFirst = sidePutsNewFirst(side)

  function mapNode(node: EditorLayoutNode): EditorLayoutNode {
    if (node.type === 'leaf') {
      if (node.groupId !== targetGroupId) return node
      splitSeq += 1
      const first = leafLayout(newFirst ? newGroupId : targetGroupId)
      const second = leafLayout(newFirst ? targetGroupId : newGroupId)
      return {
        type: 'branch',
        id: `split-${splitSeq}`,
        direction,
        children: [first, second],
        sizes: [0.5, 0.5],
      }
    }

    // Same-direction branch: insert beside the target leaf child.
    if (node.direction === direction) {
      const idx = node.children.findIndex(
        (child) => child.type === 'leaf' && child.groupId === targetGroupId
      )
      if (idx >= 0) {
        const insertAt = newFirst ? idx : idx + 1
        const children = [
          ...node.children.slice(0, insertAt),
          leafLayout(newGroupId),
          ...node.children.slice(insertAt),
        ]
        const sizes = equalGroupSizes(children.length)
        return { ...node, children, sizes }
      }
    }

    return { ...node, children: node.children.map(mapNode) }
  }

  return coerceLayout(mapNode(root))
}

export function removeGroupFromLayout(
  root: EditorLayoutNode,
  groupId: string
): EditorLayoutNode | null {
  function remove(node: EditorLayoutNode): EditorLayoutNode | null {
    if (node.type === 'leaf') return node.groupId === groupId ? null : node
    const children = node.children
      .map(remove)
      .filter((child): child is EditorLayoutNode => child != null)
    if (children.length === 0) return null
    const [onlyChild] = children
    if (children.length === 1 && onlyChild) return onlyChild
    return {
      ...node,
      children,
      sizes: equalGroupSizes(children.length),
    }
  }
  return remove(root)
}

/** Drop leaves whose groupId is missing (e.g. empty groups skipped on session restore). */
export function pruneLayoutToGroupIds(
  root: EditorLayoutNode,
  groupIds: ReadonlySet<string>
): EditorLayoutNode | null {
  function prune(node: EditorLayoutNode): EditorLayoutNode | null {
    if (node.type === 'leaf') return groupIds.has(node.groupId) ? node : null
    const children: EditorLayoutNode[] = []
    const sizes: number[] = []
    for (let i = 0; i < node.children.length; i++) {
      const child = node.children[i]
      if (!child) continue
      const next = prune(child)
      if (!next) continue
      children.push(next)
      sizes.push(node.sizes[i] ?? 1)
    }
    if (children.length === 0) return null
    const [onlyChild] = children
    if (children.length === 1 && onlyChild) return onlyChild
    return {
      ...node,
      children,
      sizes: normalizeGroupSizes(sizes, children.length),
    }
  }
  return prune(root)
}

export function collectLayoutGroupIds(node: EditorLayoutNode): string[] {
  if (node.type === 'leaf') return [node.groupId]
  return node.children.flatMap(collectLayoutGroupIds)
}

export function updateBranchSizes(
  root: EditorLayoutNode,
  branchId: string,
  sizes: number[]
): EditorLayoutNode {
  if (root.type === 'leaf') return root
  if (root.id === branchId) {
    return { ...root, sizes: normalizeGroupSizes(sizes, root.children.length) }
  }
  return {
    ...root,
    children: root.children.map((child) => updateBranchSizes(child, branchId, sizes)),
  }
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
