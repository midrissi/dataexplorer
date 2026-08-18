import { type TrustedFolderDirEntry, TrustedFolderError } from './types'

function pathSeparator(root: string): '/' | '\\' {
  if (/^[A-Za-z]:[\\/]/.test(root) || (root.includes('\\') && !root.startsWith('/'))) {
    return '\\'
  }
  return '/'
}

function stripTrailingSep(path: string, sep: '/' | '\\'): string {
  if (path.length <= 1) return path
  let end = path.length
  while (end > 1 && (path[end - 1] === '/' || path[end - 1] === '\\')) end -= 1
  if (sep === '\\' && /^[A-Za-z]:$/.test(path.slice(0, end))) return `${path.slice(0, end)}\\`
  return path.slice(0, end)
}

function normalizeRoot(root: string): string {
  const sep = pathSeparator(root)
  return stripTrailingSep(root.replace(/[\\/]+/g, sep), sep)
}

/** Split a relative POSIX path; reject `..`, empty, and absolute segments. */
export function splitSafeRelativePath(relative: string): string[] {
  const trimmed = relative.trim()
  if (!trimmed) {
    throw new TrustedFolderError('invalid-path', 'Relative path is empty')
  }
  if (trimmed.startsWith('/') || trimmed.startsWith('\\') || /^[A-Za-z]:[\\/]/.test(trimmed)) {
    throw new TrustedFolderError('invalid-path', 'Absolute paths are not allowed')
  }
  const parts: string[] = []
  for (const raw of trimmed.replace(/\\/g, '/').split('/')) {
    if (!raw || raw === '.') continue
    if (raw === '..' || raw.includes('\0')) {
      throw new TrustedFolderError('invalid-path', 'Path must stay inside the trusted folder')
    }
    parts.push(raw)
  }
  if (parts.length === 0) {
    throw new TrustedFolderError('invalid-path', 'Relative path is empty')
  }
  return parts
}

export function joinTrustedPath(root: string, relative: string): string {
  const sep = pathSeparator(root)
  const base = normalizeRoot(root)
  const parts = splitSafeRelativePath(relative)
  return `${base}${sep}${parts.join(sep)}`
}

export function isPathInsideRoot(root: string, candidate: string): boolean {
  const sep = pathSeparator(root)
  const nRoot = normalizeRoot(root).toLowerCase()
  const nCand = normalizeRoot(candidate).toLowerCase()
  if (nCand === nRoot) return true
  const prefix = nRoot.endsWith(sep) ? nRoot : `${nRoot}${sep}`
  return nCand.startsWith(prefix)
}

export function relativePathFromRoot(root: string, absolute: string): string {
  const sep = pathSeparator(root)
  const nRoot = normalizeRoot(root)
  const nAbs = normalizeRoot(absolute)
  if (!isPathInsideRoot(nRoot, nAbs)) {
    throw new TrustedFolderError('invalid-path', 'Path must stay inside the trusted folder')
  }
  if (nAbs.length === nRoot.length) return ''
  const prefix = nRoot.endsWith(sep) ? nRoot : `${nRoot}${sep}`
  return nAbs.slice(prefix.length).replace(/\\/g, '/')
}

export function folderNameFromPath(path: string): string {
  const parts = path.split(/[\\/]/).filter(Boolean)
  return parts[parts.length - 1] ?? 'folder'
}

export function aliasFromPath(path: string): string {
  const name = folderNameFromPath(path)
  let alias = name.replace(/[^A-Za-z0-9_]/g, '_')
  if (!alias || !/^[A-Za-z_]/.test(alias)) alias = `f_${alias}`
  return alias.slice(0, 64)
}

export function sortTrustedDirEntries(
  entries: readonly TrustedFolderDirEntry[]
): TrustedFolderDirEntry[] {
  return [...entries].sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === 'directory' ? -1 : 1
    return a.name.localeCompare(b.name)
  })
}
