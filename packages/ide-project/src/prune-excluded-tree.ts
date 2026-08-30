import type { ProjectTreeNode } from '@4d/ide-extension-api'
import { isPathExcluded } from './path-exclusion'

/** `foo/bar/**` or `foo/bar.txt` with no wildcards → exact tree id. */
export function isSimpleRelativeExcludePattern(pattern: string): boolean {
  const trimmed = pattern.trim()
  if (!trimmed) return false
  const body = trimmed.endsWith('/**') ? trimmed.slice(0, -3) : trimmed
  return body.length > 0 && !/[*?]/.test(body)
}

export function relativeIdFromSimpleExcludePattern(pattern: string): string {
  const trimmed = pattern.trim()
  return trimmed.endsWith('/**') ? trimmed.slice(0, -3) : trimmed
}

/**
 * Drop nodes by exact relative id (and leave the rest untouched).
 * Right-click Exclude always produces simple path patterns — O(n) Set lookups, no globs.
 */
export function removeExplorerNodesByRelativeIds(
  nodes: readonly ProjectTreeNode[],
  ids: ReadonlySet<string>
): ProjectTreeNode[] {
  if (ids.size === 0 || nodes.length === 0) return [...nodes]

  // Top-level excludes (right-click on a root folder) — no need to walk descendants.
  let onlyRootIds = true
  for (const id of ids) {
    if (id.includes('/')) {
      onlyRootIds = false
      break
    }
  }
  if (onlyRootIds) {
    return nodes.filter((node) => !ids.has(node.id))
  }

  const result: ProjectTreeNode[] = []
  for (const node of nodes) {
    if (ids.has(node.id)) continue
    if (!node.children?.length) {
      result.push(node)
      continue
    }
    const children = removeExplorerNodesByRelativeIds(node.children, ids)
    result.push(children === node.children ? node : { ...node, children })
  }
  return result
}

/**
 * Drop nodes matching exclude globs from an already-built tree (no filesystem I/O).
 * Used when globs are only added so the explorer can update instantly.
 */
export function pruneExcludedFromTree(
  nodes: readonly ProjectTreeNode[],
  excludeGlobs: readonly string[]
): ProjectTreeNode[] {
  if (excludeGlobs.length === 0 || nodes.length === 0) return [...nodes]

  if (excludeGlobs.every(isSimpleRelativeExcludePattern)) {
    return removeExplorerNodesByRelativeIds(
      nodes,
      new Set(excludeGlobs.map(relativeIdFromSimpleExcludePattern))
    )
  }

  const result: ProjectTreeNode[] = []
  for (const node of nodes) {
    if (isPathExcluded(node.id, excludeGlobs)) continue
    if (!node.children?.length) {
      result.push(node)
      continue
    }
    const children = pruneExcludedFromTree(node.children, excludeGlobs)
    result.push(children === node.children ? node : { ...node, children })
  }
  return result
}
