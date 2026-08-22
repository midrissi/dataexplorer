import { posixDirname } from './glob'
import { filesTemplateToken, parseStandaloneFilesTemplate } from './parse'
import { isPathInsideRoot, joinTrustedPath, relativePathFromRoot } from './path'
import { findTrustedFolder } from './resolve-file'
import type { TrustedFolder } from './types'
import { TrustedFolderError } from './types'

export type RevealTrustedFileTarget = {
  folderId: string
  selectedPath: string
  selectedKind: 'file'
  expandedPaths: string[]
  currentDir: string | null
}

/** Build explorer selection so the Files tab can show this path. */
export function explorerStateForTrustedFile(
  folders: readonly TrustedFolder[],
  alias: string,
  relativePath: string
): RevealTrustedFileTarget {
  const folder = findTrustedFolder(folders, alias)
  if (!folder) {
    throw new TrustedFolderError('missing-folder', `Unknown trusted folder "${alias}"`)
  }
  const absolutePath = joinTrustedPath(folder.path, relativePath)
  const parentRel = posixDirname(relativePath)
  const expandedPaths = [folder.path]
  if (parentRel) {
    const segments = parentRel.split('/')
    let acc = ''
    for (const segment of segments) {
      acc = acc ? `${acc}/${segment}` : segment
      expandedPaths.push(joinTrustedPath(folder.path, acc))
    }
  }
  return {
    folderId: folder.id,
    selectedPath: absolutePath,
    selectedKind: 'file',
    expandedPaths,
    currentDir: parentRel || null,
  }
}

export function explorerStateForFileRef(
  folders: readonly TrustedFolder[],
  fileRef: string
): RevealTrustedFileTarget {
  const parsed = parseStandaloneFilesTemplate(fileRef)
  if (!parsed.relativePath) {
    throw new TrustedFolderError('invalid-path', 'File reference must include a relative path')
  }
  return explorerStateForTrustedFile(folders, parsed.alias, parsed.relativePath)
}

export function fileRefDisplayPath(alias: string, relativePath: string): string {
  return `${alias}/${relativePath.replace(/\\/g, '/')}`
}

export function fileRefToken(alias: string, relativePath: string): string {
  return filesTemplateToken(alias, relativePath)
}

export function absolutePathForFileRef(
  folders: readonly TrustedFolder[],
  alias: string,
  relativePath: string
): string {
  const folder = findTrustedFolder(folders, alias)
  if (!folder) {
    throw new TrustedFolderError('missing-folder', `Unknown trusted folder "${alias}"`)
  }
  return joinTrustedPath(folder.path, relativePath)
}

export function relativeFromTrustedAbsolute(
  folders: readonly TrustedFolder[],
  absolutePath: string
): { alias: string; relativePath: string } | null {
  const matches = folders.filter((folder) => isPathInsideRoot(folder.path, absolutePath))
  const folder = [...matches].sort((a, b) => b.path.length - a.path.length)[0]
  if (!folder) return null
  const relativePath = relativePathFromRoot(folder.path, absolutePath)
  if (!relativePath) return null
  return { alias: folder.alias, relativePath }
}
