import type { FileSystemService, ProjectInfo, ProjectTreeNode } from '@4d/ide-extension-api'
import { isPathExcluded } from './path-exclusion'
import {
  DATABASE_METHODS,
  databaseMethodLabelKey,
  PACKAGE_HIDDEN_NAMES,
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

  return nodes.sort(compareNodes)
}

function compareNodes(a: ProjectTreeNode, b: ProjectTreeNode): number {
  if (a.kind !== b.kind) return a.kind === 'directory' ? -1 : 1
  return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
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

/**
 * Build a 4D-style virtual explorer tree from {@link VIRTUAL_EXPLORER_ENTRIES}.
 */
export async function buildVirtualExplorerTree(
  fs: FileSystemService,
  project: ProjectInfo,
  excludeGlobs: readonly string[]
): Promise<ProjectTreeNode[]> {
  const packageRoot = normalize(project.rootPath)
  const sourcesPath = normalize(project.sourcesPath)
  const roots = { packageRoot, sourcesPath }

  const top: ProjectTreeNode[] = []
  for (const entry of VIRTUAL_EXPLORER_ENTRIES) {
    top.push(await buildConfiguredNode(fs, packageRoot, roots, entry, excludeGlobs))
  }

  const claimed = new Set(top.map((node) => normalize(node.path)))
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

  for (const entry of await listDir(fs, packageRoot)) {
    if (PACKAGE_HIDDEN_NAMES.has(entry.name)) continue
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

  extras.sort(compareNodes)
  return [...top, ...extras]
}
