import type { GitChange } from './git-types'

export type ScmTreeDirNode = {
  kind: 'dir'
  /** Full directory path without trailing slash ('' for virtual root children). */
  path: string
  name: string
  children: ScmTreeNode[]
  /** Descendant file count. */
  fileCount: number
  /** Repo-relative paths of all descendant files (for stage/discard). */
  filePaths: string[]
}

export type ScmTreeFileNode = {
  kind: 'file'
  change: GitChange
  name: string
  path: string
}

export type ScmTreeNode = ScmTreeDirNode | ScmTreeFileNode

/** Flat row used for rendering / selection after expand/collapse. */
export type ScmTreeFlatRow =
  | { kind: 'dir'; node: ScmTreeDirNode; depth: number }
  | { kind: 'file'; node: ScmTreeFileNode; depth: number }

/**
 * Build a path tree from SCM changes (VS Code “View as Tree”).
 * Directories with a single child dir are kept as separate segments (no compression).
 */
export function buildScmTree(changes: readonly GitChange[]): ScmTreeNode[] {
  type MutableDir = {
    kind: 'dir'
    path: string
    name: string
    dirs: Map<string, MutableDir>
    files: ScmTreeFileNode[]
  }

  const root: MutableDir = { kind: 'dir', path: '', name: '', dirs: new Map(), files: [] }

  for (const change of changes) {
    const full = change.path.replace(/\\/g, '/').replace(/\/+$/, '')
    if (!full) continue
    const parts = full.split('/')
    let node = root
    for (let i = 0; i < parts.length - 1; i++) {
      const name = parts[i] ?? ''
      const path = parts.slice(0, i + 1).join('/')
      let child = node.dirs.get(name)
      if (!child) {
        child = { kind: 'dir', path, name, dirs: new Map(), files: [] }
        node.dirs.set(name, child)
      }
      node = child
    }
    const name = parts[parts.length - 1] ?? full
    node.files.push({ kind: 'file', change, name, path: full })
  }

  function finalize(dir: MutableDir): ScmTreeDirNode {
    const children: ScmTreeNode[] = []
    const dirNames = [...dir.dirs.keys()].sort((a, b) => a.localeCompare(b))
    for (const name of dirNames) {
      const child = dir.dirs.get(name)
      if (child) children.push(finalize(child))
    }
    const files = [...dir.files].sort((a, b) => a.name.localeCompare(b.name))
    children.push(...files)

    const filePaths: string[] = []
    for (const child of children) {
      if (child.kind === 'file') filePaths.push(child.path)
      else filePaths.push(...child.filePaths)
    }

    return {
      kind: 'dir',
      path: dir.path,
      name: dir.name,
      children,
      fileCount: filePaths.length,
      filePaths,
    }
  }

  const top = finalize(root)
  return top.children
}

/**
 * Flatten tree for display. Directories not in `expanded` are shown closed
 * (children omitted). Missing from the set = expanded (default open).
 */
export function flattenScmTree(
  nodes: readonly ScmTreeNode[],
  options: {
    collapsedDirs?: ReadonlySet<string>
    depth?: number
  } = {}
): ScmTreeFlatRow[] {
  const collapsed = options.collapsedDirs ?? new Set<string>()
  const depth = options.depth ?? 0
  const rows: ScmTreeFlatRow[] = []

  for (const node of nodes) {
    if (node.kind === 'file') {
      rows.push({ kind: 'file', node, depth })
      continue
    }
    rows.push({ kind: 'dir', node, depth })
    if (!collapsed.has(node.path)) {
      rows.push(...flattenScmTree(node.children, { collapsedDirs: collapsed, depth: depth + 1 }))
    }
  }
  return rows
}

export function scmTreeRowKey(row: ScmTreeFlatRow): string {
  return row.kind === 'file' ? row.node.path : `tree:${row.node.path}`
}

export function scmTreeRowPaths(row: ScmTreeFlatRow): string[] {
  return row.kind === 'file' ? [row.node.path] : row.node.filePaths
}

/** All directory paths in the tree (depth-first). */
export function collectScmTreeDirPaths(nodes: readonly ScmTreeNode[]): string[] {
  const paths: string[] = []
  const walk = (list: readonly ScmTreeNode[]) => {
    for (const node of list) {
      if (node.kind !== 'dir') continue
      paths.push(node.path)
      walk(node.children)
    }
  }
  walk(nodes)
  return paths
}

export type ScmTreeExpandState = 'expanded' | 'collapsed' | 'mixed'

/** Tri-state for expand/collapse-all from the collapsed-dirs set. */
export function scmTreeExpandState(
  dirPaths: readonly string[],
  collapsedDirs: ReadonlySet<string>
): ScmTreeExpandState {
  if (dirPaths.length === 0) return 'expanded'
  let collapsed = 0
  for (const path of dirPaths) {
    if (collapsedDirs.has(path)) collapsed += 1
  }
  if (collapsed === 0) return 'expanded'
  if (collapsed === dirPaths.length) return 'collapsed'
  return 'mixed'
}

/** Aggregate expand state across multiple SCM tree sections. */
export function scmGlobalTreeExpandState(
  sections: readonly { dirPaths: readonly string[]; collapsedDirs: ReadonlySet<string> }[]
): ScmTreeExpandState {
  let total = 0
  let collapsed = 0
  for (const section of sections) {
    for (const path of section.dirPaths) {
      total += 1
      if (section.collapsedDirs.has(path)) collapsed += 1
    }
  }
  if (total === 0) return 'expanded'
  if (collapsed === 0) return 'expanded'
  if (collapsed === total) return 'collapsed'
  return 'mixed'
}
