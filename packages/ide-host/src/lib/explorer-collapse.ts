/** Depth of an explorer relative path (`Sources` → 0, `Sources/Classes` → 1). */
export function explorerPathDepth(relativePath: string): number {
  const parts = relativePath.replace(/\\/g, '/').split('/').filter(Boolean)
  return Math.max(0, parts.length - 1)
}

/**
 * Collapse only the deepest currently expanded folders (one tree level per call).
 * Repeated calls walk the tree closed from the leaves toward the root.
 */
export function collapseDeepestExplorerLevel(expandedPaths: readonly string[]): string[] {
  if (expandedPaths.length === 0) return []
  let maxDepth = 0
  for (const path of expandedPaths) {
    maxDepth = Math.max(maxDepth, explorerPathDepth(path))
  }
  if (maxDepth === 0) return []
  return expandedPaths.filter((path) => explorerPathDepth(path) < maxDepth)
}
