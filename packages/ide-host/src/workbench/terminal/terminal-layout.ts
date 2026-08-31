import {
  equalGroupSizes,
  normalizeGroupSizes,
  resizeGroupSizes,
  splitGridTracks,
} from '../../lib/editor-groups'

export type TerminalSplitDirection = 'horizontal' | 'vertical'
export type TerminalSplitSide = 'left' | 'right' | 'top' | 'bottom'

export type TerminalLayoutNode =
  | { type: 'leaf'; sessionId: string }
  | {
      type: 'branch'
      id: string
      direction: TerminalSplitDirection
      children: TerminalLayoutNode[]
      sizes: number[]
    }

let splitSeq = 0

export function leafTerminalLayout(sessionId: string): TerminalLayoutNode {
  return { type: 'leaf', sessionId }
}

function sideDirection(side: TerminalSplitSide): TerminalSplitDirection {
  return side === 'left' || side === 'right' ? 'horizontal' : 'vertical'
}

function sidePutsNewFirst(side: TerminalSplitSide): boolean {
  return side === 'left' || side === 'top'
}

export function coerceTerminalLayout(node: TerminalLayoutNode): TerminalLayoutNode {
  if (node.type === 'leaf') return node
  const children = node.children.map(coerceTerminalLayout)
  if (children.length === 0) return leafTerminalLayout('missing')
  const [only] = children
  if (children.length === 1 && only) return only
  return {
    ...node,
    children,
    sizes: normalizeGroupSizes(node.sizes, children.length),
  }
}

/** Split so `newSessionId` appears on `side` of `targetSessionId`. Default: right (vertical columns). */
export function splitTerminalLayout(
  root: TerminalLayoutNode,
  targetSessionId: string,
  newSessionId: string,
  side: TerminalSplitSide = 'right'
): TerminalLayoutNode {
  const direction = sideDirection(side)
  const newFirst = sidePutsNewFirst(side)

  function mapNode(node: TerminalLayoutNode): TerminalLayoutNode {
    if (node.type === 'leaf') {
      if (node.sessionId !== targetSessionId) return node
      splitSeq += 1
      const first = leafTerminalLayout(newFirst ? newSessionId : targetSessionId)
      const second = leafTerminalLayout(newFirst ? targetSessionId : newSessionId)
      return {
        type: 'branch',
        id: `term-split-${splitSeq}`,
        direction,
        children: [first, second],
        sizes: [0.5, 0.5],
      }
    }

    if (node.direction === direction) {
      const idx = node.children.findIndex(
        (child) => child.type === 'leaf' && child.sessionId === targetSessionId
      )
      if (idx >= 0) {
        const insertAt = newFirst ? idx : idx + 1
        const children = [
          ...node.children.slice(0, insertAt),
          leafTerminalLayout(newSessionId),
          ...node.children.slice(insertAt),
        ]
        return { ...node, children, sizes: equalGroupSizes(children.length) }
      }
    }

    return { ...node, children: node.children.map(mapNode) }
  }

  return coerceTerminalLayout(mapNode(root))
}

export function removeSessionFromLayout(
  root: TerminalLayoutNode,
  sessionId: string
): TerminalLayoutNode | null {
  function remove(node: TerminalLayoutNode): TerminalLayoutNode | null {
    if (node.type === 'leaf') return node.sessionId === sessionId ? null : node
    const children = node.children
      .map(remove)
      .filter((child): child is TerminalLayoutNode => child != null)
    if (children.length === 0) return null
    const [only] = children
    if (children.length === 1 && only) return only
    return { ...node, children, sizes: equalGroupSizes(children.length) }
  }
  return remove(root)
}

export function collectLayoutSessionIds(node: TerminalLayoutNode): string[] {
  if (node.type === 'leaf') return [node.sessionId]
  return node.children.flatMap(collectLayoutSessionIds)
}

export function updateTerminalBranchSizes(
  root: TerminalLayoutNode,
  branchId: string,
  sizes: number[]
): TerminalLayoutNode {
  if (root.type === 'leaf') return root
  if (root.id === branchId) {
    return { ...root, sizes: normalizeGroupSizes(sizes, root.children.length) }
  }
  return {
    ...root,
    children: root.children.map((child) => updateTerminalBranchSizes(child, branchId, sizes)),
  }
}

export function resizeTerminalBranch(
  root: TerminalLayoutNode,
  branchId: string,
  index: number,
  deltaRatio: number
): TerminalLayoutNode {
  if (root.type === 'leaf') return root
  if (root.id === branchId) {
    return { ...root, sizes: resizeGroupSizes(root.sizes, index, deltaRatio) }
  }
  return {
    ...root,
    children: root.children.map((child) =>
      resizeTerminalBranch(child, branchId, index, deltaRatio)
    ),
  }
}

export function equalTerminalSizes(count: number): number[] {
  return equalGroupSizes(count)
}

/** Flat horizontal split of the given session ids (reload fallback when layout is missing). */
export function horizontalLayoutFromSessionIds(sessionIds: string[]): TerminalLayoutNode | null {
  if (sessionIds.length === 0) return null
  if (sessionIds.length === 1) {
    const only = sessionIds[0]
    return only ? leafTerminalLayout(only) : null
  }
  splitSeq += 1
  return {
    type: 'branch',
    id: `term-split-${splitSeq}`,
    direction: 'horizontal',
    children: sessionIds.map((id) => leafTerminalLayout(id)),
    sizes: equalGroupSizes(sessionIds.length),
  }
}

export function terminalGridTracks(sizes: number[]): string {
  return splitGridTracks(sizes)
}

/** One VS Code-style terminal group (owns a split tree). */
export interface TerminalGroup {
  id: string
  layout: TerminalLayoutNode
}

let groupSeq = 0

export function createTerminalGroupId(): string {
  groupSeq += 1
  return `term-group-${groupSeq}`
}

export function createTerminalGroup(layout: TerminalLayoutNode, id?: string): TerminalGroup {
  return { id: id ?? createTerminalGroupId(), layout }
}

export function findGroupContainingSession(
  groups: TerminalGroup[],
  sessionId: string
): TerminalGroup | undefined {
  return groups.find((group) => collectLayoutSessionIds(group.layout).includes(sessionId))
}

/** Apply a layout update to one group; drop the group if the layout becomes empty. */
export function updateGroupLayout(
  groups: TerminalGroup[],
  groupId: string,
  layout: TerminalLayoutNode | null
): TerminalGroup[] {
  const next: TerminalGroup[] = []
  for (const group of groups) {
    if (group.id !== groupId) {
      next.push(group)
      continue
    }
    if (layout) next.push({ ...group, layout })
  }
  return next
}

export function removeSessionFromGroups(
  groups: TerminalGroup[],
  sessionId: string
): TerminalGroup[] {
  const next: TerminalGroup[] = []
  for (const group of groups) {
    if (!collectLayoutSessionIds(group.layout).includes(sessionId)) {
      next.push(group)
      continue
    }
    const layout = removeSessionFromLayout(group.layout, sessionId)
    if (layout) next.push({ ...group, layout })
  }
  return next
}
