import type { FileSystemService, ProjectInfo, ProjectTreeNode } from '@4d/ide-extension-api'
import { isPathExcluded } from './path-exclusion'
import {
  DATABASE_METHODS,
  databaseMethodLabelKey,
  PACKAGE_HIDDEN_NAMES,
  PACKAGE_PROMOTE_IF_PRESENT,
  resolveVirtualAbsolutePath,
  SOURCES_LAYOUT_FOLDERS,
  VIRTUAL_EXPLORER_ENTRIES,
  type VirtualExplorerEntry,
  type VirtualFolderEntry,
} from './virtual-explorer-config'

function normalize(path: string): string {
  return path.replace(/\\/g, '/').replace(/\/+$/, '')
}

function join(...parts: string[]): string {
  return normalize(parts.join('/'))
}

function relativeId(rootPath: string, absolutePath: string): string {
  const root = normalize(rootPath)
  const abs = normalize(absolutePath)
  if (abs === root) return ''
  if (abs.startsWith(`${root}/`)) return abs.slice(root.length + 1)
  return abs
}

type ListEntry = { name: string; kind: 'file' | 'directory' }

async function listDir(fs: FileSystemService, dirPath: string): Promise<ListEntry[]> {
  const listFn = (
    fs as FileSystemService & {
      listDir?(path: string): Promise<ListEntry[]>
    }
  ).listDir
  if (!listFn) return []
  try {
    return await listFn(dirPath)
  } catch {
    return []
  }
}

async function buildRealChildren(
  fs: FileSystemService,
  rootPath: string,
  currentDir: string,
  excludeGlobs: readonly string[]
): Promise<ProjectTreeNode[]> {
  const entries = await listDir(fs, currentDir)
  const nodes: ProjectTreeNode[] = []

  for (const entry of entries) {
    const fullPath = join(currentDir, entry.name)
    const id = relativeId(rootPath, fullPath)
    if (isPathExcluded(id, excludeGlobs)) continue
    if (entry.kind === 'directory') {
      const children = await buildRealChildren(fs, rootPath, fullPath, excludeGlobs)
      nodes.push({
        id,
        name: entry.name,
        path: fullPath,
        kind: 'directory',
        children,
        exists: true,
      })
    } else {
      nodes.push({
        id,
        name: entry.name,
        path: fullPath,
        kind: 'file',
        exists: true,
      })
    }
  }

  return sortExplorerNodes(nodes)
}

function compareNodes(a: ProjectTreeNode, b: ProjectTreeNode): number {
  if (a.kind !== b.kind) return a.kind === 'directory' ? -1 : 1
  return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
}

/** Folders first, then files; alphabetical within each kind (case-insensitive). */
export function sortExplorerNodes(nodes: ProjectTreeNode[]): ProjectTreeNode[] {
  return [...nodes].sort(compareNodes)
}

async function buildDatabaseMethodChildren(
  fs: FileSystemService,
  rootPath: string,
  databaseMethodsDir: string
): Promise<ProjectTreeNode[]> {
  const nodes: ProjectTreeNode[] = []
  for (const method of DATABASE_METHODS) {
    const absolutePath = join(databaseMethodsDir, method.fileName)
    const exists = await fs.exists(absolutePath).catch(() => false)
    nodes.push({
      id: relativeId(rootPath, absolutePath),
      name: method.fileName,
      path: absolutePath,
      kind: 'file',
      exists,
      labelKey: databaseMethodLabelKey(method.id),
    })
  }
  return nodes
}

async function buildConfiguredNode(
  fs: FileSystemService,
  rootPath: string,
  roots: { packageRoot: string; sourcesPath: string },
  entry: VirtualExplorerEntry,
  excludeGlobs: readonly string[]
): Promise<ProjectTreeNode> {
  const absolutePath = resolveVirtualAbsolutePath(entry, roots)
  const exists = await fs.exists(absolutePath).catch(() => false)

  if (entry.kind === 'file') {
    return {
      id: relativeId(rootPath, absolutePath),
      name: entry.name,
      path: absolutePath,
      kind: 'file',
      exists,
      labelKey: entry.labelKey,
    }
  }

  const folder = entry as VirtualFolderEntry
  let children: ProjectTreeNode[] = []
  if (folder.fixedChildren === 'databaseMethods') {
    children = await buildDatabaseMethodChildren(fs, rootPath, absolutePath)
  } else if (exists) {
    children = await buildRealChildren(fs, rootPath, absolutePath, excludeGlobs)
  }

  return {
    id: relativeId(rootPath, absolutePath),
    name: folder.name,
    path: absolutePath,
    kind: 'directory',
    children,
    exists,
    labelKey: folder.labelKey,
  }
}

function entryKey(entry: Pick<VirtualExplorerEntry, 'base' | 'path'>): string {
  return `${entry.base}:${entry.path}`
}

export type ContributedVirtualFolder = VirtualFolderEntry & {
  /** Insert after this curated folder name (e.g. `WebFolder`). */
  after?: string
}

/**
 * Merge curated entries with extension-contributed folders.
 * Contributed folders insert after `after` (or after the last curated directory).
 */
export function mergeVirtualExplorerEntries(
  contributed: readonly ContributedVirtualFolder[] = []
): VirtualExplorerEntry[] {
  const result: VirtualExplorerEntry[] = [...VIRTUAL_EXPLORER_ENTRIES]
  const seen = new Set(result.map(entryKey))

  for (const entry of contributed) {
    const key = entryKey(entry)
    if (seen.has(key)) continue
    seen.add(key)

    const { after, ...folder } = entry
    let insertAt = result.findIndex((item) => item.kind === 'file')
    if (insertAt < 0) insertAt = result.length
    if (after) {
      const afterIdx = result.findIndex((item) => item.name === after)
      if (afterIdx >= 0) insertAt = afterIdx + 1
    }

    result.splice(insertAt, 0, folder)
  }

  return result
}

export type BuildVirtualExplorerTreeOptions = {
  /** Extra folders from enabled extensions (`contributes.explorerFolders`). */
  contributedEntries?: readonly ContributedVirtualFolder[]
}

/**
 * Build a 4D-style virtual explorer tree from curated + contributed entries.
 */
export async function buildVirtualExplorerTree(
  fs: FileSystemService,
  project: ProjectInfo,
  excludeGlobs: readonly string[],
  options?: BuildVirtualExplorerTreeOptions
): Promise<ProjectTreeNode[]> {
  const packageRoot = normalize(project.rootPath)
  const sourcesPath = normalize(project.sourcesPath)
  const roots = { packageRoot, sourcesPath }

  const curated = mergeVirtualExplorerEntries(options?.contributedEntries ?? [])
  const top: ProjectTreeNode[] = []
  for (const entry of curated) {
    top.push(await buildConfiguredNode(fs, packageRoot, roots, entry, excludeGlobs))
  }

  const claimed = new Set(top.map((node) => normalize(node.path)))
  const claimedKeys = new Set(curated.map(entryKey))

  for (const promote of PACKAGE_PROMOTE_IF_PRESENT) {
    if (claimedKeys.has(entryKey(promote))) continue
    const absolutePath = resolveVirtualAbsolutePath(promote, roots)
    if (claimed.has(normalize(absolutePath))) continue
    const exists = await fs.exists(absolutePath).catch(() => false)
    if (!exists) continue
    const node = await buildConfiguredNode(fs, packageRoot, roots, promote, excludeGlobs)
    const insertAt = (() => {
      const fileIdx = top.findIndex((item) => item.kind === 'file')
      return fileIdx >= 0 ? fileIdx : top.length
    })()
    top.splice(insertAt, 0, node)
    claimed.add(normalize(node.path))
  }

  const extras: ProjectTreeNode[] = []

  for (const entry of await listDir(fs, sourcesPath)) {
    const fullPath = join(sourcesPath, entry.name)
    if (claimed.has(fullPath)) continue

    if (entry.kind === 'directory') {
      const layout = SOURCES_LAYOUT_FOLDERS[entry.name]
      if (layout?.hideFromExtras) continue
      if (layout && !layout.promoteIfPresent) continue
      // Unknown Sources dirs, or promoteIfPresent folders.
      extras.push({
        id: relativeId(packageRoot, fullPath),
        name: entry.name,
        path: fullPath,
        kind: 'directory',
        children: await buildRealChildren(fs, packageRoot, fullPath, excludeGlobs),
        exists: true,
      })
      continue
    }

    const id = relativeId(packageRoot, fullPath)
    if (isPathExcluded(id, excludeGlobs)) continue
    extras.push({
      id,
      name: entry.name,
      path: fullPath,
      kind: 'file',
      exists: true,
    })
  }

  const hiddenPackageNames = new Set([
    ...PACKAGE_HIDDEN_NAMES,
    ...curated.filter((entry) => entry.base === 'package').map((entry) => entry.name),
    ...PACKAGE_PROMOTE_IF_PRESENT.map((entry) => entry.name),
  ])

  for (const entry of await listDir(fs, packageRoot)) {
    if (hiddenPackageNames.has(entry.name)) continue
    const fullPath = join(packageRoot, entry.name)
    const id = relativeId(packageRoot, fullPath)
    if (isPathExcluded(id, excludeGlobs)) continue
    if (entry.kind === 'directory') {
      extras.push({
        id,
        name: entry.name,
        path: fullPath,
        kind: 'directory',
        children: await buildRealChildren(fs, packageRoot, fullPath, excludeGlobs),
        exists: true,
      })
    } else {
      extras.push({
        id,
        name: entry.name,
        path: fullPath,
        kind: 'file',
        exists: true,
      })
    }
  }

  return sortExplorerNodes([...top, ...extras])
}
