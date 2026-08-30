import type { GitChange } from './git-types'

/** Collapse an untracked directory when it contains at least this many files. */
export const SCM_FOLDER_COLLAPSE_MIN = 50

/** Max visible rows in an SCM change list before “Show more”. */
export const SCM_LIST_PAGE_SIZE = 200

export type ScmListItem =
  | { kind: 'file'; change: GitChange }
  | {
      kind: 'folder'
      /** Directory path without trailing slash. */
      path: string
      count: number
      children: GitChange[]
    }

/**
 * Build SCM list rows: keep tracked changes as files; collapse large untracked
 * directory trees into a single folder row (unless expanded / show-all).
 */
export function buildScmListItems(
  changes: readonly GitChange[],
  options: {
    collapseMin?: number
    expandAll?: boolean
    expandedDirs?: ReadonlySet<string>
  } = {}
): ScmListItem[] {
  const collapseMin = options.collapseMin ?? SCM_FOLDER_COLLAPSE_MIN
  const expandAll = options.expandAll === true
  const expanded = options.expandedDirs ?? new Set<string>()

  const tracked: GitChange[] = []
  const untracked: GitChange[] = []
  for (const change of changes) {
    if (change.untracked || change.status === 'untracked') untracked.push(change)
    else tracked.push(change)
  }

  const collapsed = expandAll
    ? untracked.map((change) => ({ kind: 'file' as const, change }))
    : collapseUntracked(untracked, collapseMin, expanded)

  // Preserve a stable-ish order: tracked first (as given), then untracked groups.
  return [...tracked.map((change) => ({ kind: 'file' as const, change })), ...collapsed]
}

function collapseUntracked(
  files: readonly GitChange[],
  collapseMin: number,
  expanded: ReadonlySet<string>
): ScmListItem[] {
  if (files.length === 0) return []
  if (files.length < collapseMin) {
    return files.map((change) => ({ kind: 'file' as const, change }))
  }

  const normalized = files.map((change) => ({
    change,
    path: change.path.replace(/\\/g, '/').replace(/\/+$/, ''),
  }))

  // Count files under each directory prefix.
  const counts = new Map<string, number>()
  for (const { path } of normalized) {
    let idx = path.indexOf('/')
    while (idx >= 0) {
      const dir = path.slice(0, idx)
      counts.set(dir, (counts.get(dir) ?? 0) + 1)
      idx = path.indexOf('/', idx + 1)
    }
  }

  // Prefer shallow dirs so `node_modules` wins over nested packages.
  const candidates = [...counts.entries()]
    .filter(([, count]) => count >= collapseMin)
    .map(([dir]) => dir)
    .sort((a, b) => a.split('/').length - b.split('/').length || a.localeCompare(b))

  const collapsedDirs: string[] = []
  for (const dir of candidates) {
    // Expanded dirs (and their descendants) stay as file lists.
    if (
      [...expanded].some((expandedDir) => dir === expandedDir || dir.startsWith(`${expandedDir}/`))
    ) {
      continue
    }
    if (collapsedDirs.some((picked) => dir === picked || dir.startsWith(`${picked}/`))) continue
    collapsedDirs.push(dir)
  }

  if (collapsedDirs.length === 0) {
    return files.map((change) => ({ kind: 'file' as const, change }))
  }

  const used = new Set<string>()
  const items: ScmListItem[] = []

  for (const dir of collapsedDirs) {
    const children: GitChange[] = []
    for (const { change, path } of normalized) {
      if (path === dir || path.startsWith(`${dir}/`)) {
        children.push(change)
        used.add(path)
      }
    }
    if (children.length === 0) continue
    items.push({ kind: 'folder', path: dir, count: children.length, children })
  }

  for (const { change, path } of normalized) {
    if (used.has(path)) continue
    items.push({ kind: 'file', change })
  }

  return items
}

/** Paths to act on for a list item (folder → all children). */
export function scmItemActionPaths(item: ScmListItem): string[] {
  if (item.kind === 'file') return [item.change.path]
  return item.children.map((child) => child.path)
}

/** Selection key for multi-select (folder uses directory path). */
export function scmItemKey(item: ScmListItem): string {
  return item.kind === 'file' ? item.change.path : `dir:${item.path}`
}

export function scmItemRepoPath(item: ScmListItem): string {
  return item.kind === 'file' ? item.change.path : item.path
}

/**
 * Slice list for paging. `limit` is max rows; returns remaining file count
 * (folder children counted individually for the “more” label).
 */
export function pageScmListItems(
  items: readonly ScmListItem[],
  limit: number
): { visible: ScmListItem[]; hiddenFileCount: number } {
  if (limit <= 0 || items.length <= limit) {
    return { visible: [...items], hiddenFileCount: 0 }
  }
  const visible = items.slice(0, limit)
  let hiddenFileCount = 0
  for (const item of items.slice(limit)) {
    hiddenFileCount += item.kind === 'file' ? 1 : item.count
  }
  return { visible, hiddenFileCount }
}
