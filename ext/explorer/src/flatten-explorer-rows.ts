import type { ProjectTreeNode } from '@4d/ide-extension-api'
import type { ExplorerCreateKind } from './explorer-create-row'

export type ExplorerFlatNodeRow = {
  type: 'node'
  key: string
  node: ProjectTreeNode
  depth: number
}

export type ExplorerFlatCreateRow = {
  type: 'create'
  key: string
  parentPath: string
  kind: ExplorerCreateKind
  depth: number
}

export type ExplorerFlatRow = ExplorerFlatNodeRow | ExplorerFlatCreateRow

export type ExplorerInlineCreate = {
  type: 'create'
  parentPath: string
  kind: ExplorerCreateKind
}

/**
 * Flatten the project tree into visible rows for virtualization.
 * Only expanded directories (and folders hosting an inline create) contribute children.
 */
export function flattenVisibleExplorerRows(
  tree: ProjectTreeNode[],
  expandedIds: ReadonlySet<string> | readonly string[],
  inlineCreate: ExplorerInlineCreate | null,
  rootPath?: string
): ExplorerFlatRow[] {
  const expanded = expandedIds instanceof Set ? expandedIds : new Set(expandedIds)
  const rows: ExplorerFlatRow[] = []

  if (inlineCreate && rootPath && inlineCreate.parentPath === rootPath) {
    rows.push({
      type: 'create',
      key: `create:${inlineCreate.parentPath}`,
      parentPath: inlineCreate.parentPath,
      kind: inlineCreate.kind,
      depth: 0,
    })
  }

  const walk = (nodes: ProjectTreeNode[], depth: number) => {
    for (const node of nodes) {
      rows.push({
        type: 'node',
        key: `node:${node.id}`,
        node,
        depth,
      })
      if (node.kind !== 'directory') continue
      const createHere = inlineCreate !== null && inlineCreate.parentPath === node.path
      const open = expanded.has(node.id) || createHere
      if (!open) continue
      if (createHere && inlineCreate) {
        rows.push({
          type: 'create',
          key: `create:${inlineCreate.parentPath}`,
          parentPath: inlineCreate.parentPath,
          kind: inlineCreate.kind,
          depth: depth + 1,
        })
      }
      if (node.children?.length) walk(node.children, depth + 1)
    }
  }

  walk(tree, 0)
  return rows
}

export function findExplorerFlatRowIndex(
  rows: readonly ExplorerFlatRow[],
  relativePath: string
): number {
  return rows.findIndex((row) => row.type === 'node' && row.node.id === relativePath)
}
