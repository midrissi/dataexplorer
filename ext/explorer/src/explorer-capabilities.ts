import type { ExplorerCreateKind } from './explorer-create-row'
import { baseName, parentPath } from './explorer-templates'

export type ExplorerZone =
  | 'projectRoot'
  | 'sources'
  | 'methods'
  | 'classes'
  | 'databaseMethods'
  | 'forms'
  | 'other'

export interface ExplorerItemCapabilities {
  zone: ExplorerZone
  /** Allowed “New …” kinds for this target (empty → hide New). */
  canCreate: ExplorerCreateKind[]
  canOpen: boolean
  canOpenWith: boolean
  canCut: boolean
  canCopy: boolean
  canPaste: boolean
  canRename: boolean
  canDelete: boolean
  /** Hide from the tree via `4d.explorer.excludeGlobs` (not the package root). */
  canExclude: boolean
  canReveal: boolean
}

const PROTECTED_FOLDER_NAMES = new Set([
  'Sources',
  'Methods',
  'Classes',
  'DatabaseMethods',
  'Forms',
  'TableForms',
  'Triggers',
])

const PROTECTED_FILE_BASENAMES = new Set([
  'catalog.4DCatalog',
  'catalog_editor.json',
  'settings.4DSettings',
  'folders.json',
  'dependencies.json',
])

function normalize(path: string): string {
  return path.replace(/\\/g, '/').replace(/\/+$/, '')
}

function relativeTo(root: string, absolute: string): string | null {
  const base = normalize(root)
  const file = normalize(absolute)
  if (file === base) return ''
  if (!file.startsWith(`${base}/`)) return null
  return file.slice(base.length + 1)
}

function isProjectFile(name: string): boolean {
  return /\.4dproject$/i.test(name)
}

function isProtectedFile(name: string): boolean {
  if (isProjectFile(name)) return true
  return PROTECTED_FILE_BASENAMES.has(name)
}

function isProtectedFolder(relativeFromProject: string, kind: 'file' | 'directory'): boolean {
  if (kind !== 'directory') return false
  if (relativeFromProject === '' || relativeFromProject === 'Sources') return true
  const parts = relativeFromProject.split('/')
  if (parts[0] === 'Sources' && parts.length === 2 && PROTECTED_FOLDER_NAMES.has(parts[1])) {
    return true
  }
  return false
}

function databaseRootFromProjectDir(projectDir: string): string {
  const n = normalize(projectDir)
  return n.endsWith('/Project') ? n.slice(0, -'/Project'.length) : n
}

/** Explorer tree root: database package folder, or `projectDir` when not a standard layout. */
export function explorerTreeRoot(project: {
  rootPath?: string | null
  projectDir: string
}): string {
  return project.rootPath || project.projectDir
}

/** Classify an absolute path within a 4D project. */
export function resolveExplorerZone(
  absolutePath: string,
  projectDir: string,
  sourcesPath: string | null
): ExplorerZone {
  const packageRoot = databaseRootFromProjectDir(projectDir)
  if (relativeTo(packageRoot, absolutePath) === '') return 'projectRoot'

  const fromProject = relativeTo(projectDir, absolutePath)
  if (fromProject === '') return 'projectRoot'
  if (fromProject == null) return 'other'

  const fromSources = sourcesPath ? relativeTo(sourcesPath, absolutePath) : null
  if (fromSources === '') return 'sources'
  if (fromSources != null) {
    const top = fromSources.split('/')[0]?.toLowerCase() ?? ''
    if (top === 'methods') return 'methods'
    if (top === 'classes') return 'classes'
    if (top === 'databasemethods') return 'databaseMethods'
    if (top === 'forms' || top === 'tableforms') return 'forms'
    return 'other'
  }

  return 'other'
}

/**
 * Directory that new items should be created in for this target
 * (folder itself, or parent of a file).
 */
export function resolveCreateParentPath(
  path: string,
  kind: 'file' | 'directory',
  projectDir: string
): string {
  if (kind === 'directory') return path
  const parent = parentPath(path)
  return parent || projectDir
}

export function getExplorerCapabilities(input: {
  path: string
  kind: 'file' | 'directory'
  projectDir: string
  sourcesPath: string | null
  /** When false, the path is a virtual placeholder that does not exist yet. */
  exists?: boolean
}): ExplorerItemCapabilities {
  const { path, kind, projectDir, sourcesPath } = input
  const missing = input.exists === false
  const name = baseName(path)
  const fromProject = relativeTo(projectDir, path)
  const packageRoot = databaseRootFromProjectDir(projectDir)
  const zone = resolveExplorerZone(
    kind === 'directory' ? path : parentPath(path) || path,
    projectDir,
    sourcesPath
  )
  // For a file, zone is based on its containing folder; for create rules that matches siblings.
  const createZone =
    kind === 'directory' ? resolveExplorerZone(path, projectDir, sourcesPath) : zone

  const protectedNode =
    isProtectedFile(name) ||
    (fromProject != null && isProtectedFolder(fromProject, kind)) ||
    (kind === 'directory' &&
      (normalize(path) === normalize(projectDir) || normalize(path) === packageRoot))

  const canCreate = missing ? [] : createKindsForZone(createZone)
  const canPaste = canCreate.length > 0
  const fromPackage = relativeTo(packageRoot, path)
  const canExclude = !missing && fromPackage != null && fromPackage !== ''

  return {
    zone: createZone,
    canCreate,
    canOpen: kind === 'file',
    canOpenWith: kind === 'file' && !missing,
    canCut: !protectedNode && !missing,
    canCopy: !missing,
    canPaste,
    canRename: !protectedNode && !missing,
    canDelete: !protectedNode && !missing,
    canExclude,
    canReveal: !missing,
  }
}

function createKindsForZone(zone: ExplorerZone): ExplorerCreateKind[] {
  switch (zone) {
    case 'methods':
      return ['method']
    case 'classes':
      return ['class']
    case 'databaseMethods':
      // Fixed set of database method files — no freeform create from explorer.
      return []
    case 'forms':
      // Form packages are structured; avoid generic file/folder create for now.
      return []
    case 'sources':
      return ['method', 'class']
    case 'projectRoot':
      return ['file', 'directory', 'method', 'class']
    default:
      return ['file', 'directory']
  }
}

/** Whether creating `kind` under `parentAbs` is allowed. */
export function canCreateUnder(
  parentAbs: string,
  kind: ExplorerCreateKind,
  projectDir: string,
  sourcesPath: string | null
): boolean {
  const zone = resolveExplorerZone(parentAbs, projectDir, sourcesPath)
  return createKindsForZone(zone).includes(kind)
}
