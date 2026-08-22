import { fileMatchesAccept } from './file-meta'
import { posixDirname } from './glob'
import { relativePathFromRoot } from './path'
import type { TrustedFolder, TrustedFolderDirEntry } from './types'
import type { TrustedFolderExplorerState } from './ui-state'

export type TrustedFilePickerFilter = {
  id: string
  label: string
  /** HTML-style accept list. Empty / omitted means all files. */
  accept?: string
}

export type TrustedFilePickerDestination = {
  alias: string
  relativePath: string
  filename: string
}

export function isAllFilesAccept(accept: string | undefined): boolean {
  const token = accept?.trim()
  return !token || token === '*' || token === '*.*' || token === '*/*'
}

export function filterDirEntriesByAccept(
  entries: readonly TrustedFolderDirEntry[],
  accept: string | undefined
): TrustedFolderDirEntry[] {
  if (isAllFilesAccept(accept)) return [...entries]
  return entries.filter(
    (entry) => entry.kind === 'directory' || fileMatchesAccept(entry.name, accept)
  )
}

export function firstAcceptExtension(accept: string | undefined): string | undefined {
  if (isAllFilesAccept(accept)) return undefined
  for (const raw of (accept ?? '').split(',')) {
    const token = raw.trim().toLowerCase()
    if (token.startsWith('.') && token.length > 1) return token
  }
  return undefined
}

export function withAcceptExtension(fileName: string, accept: string | undefined): string {
  const ext = firstAcceptExtension(accept)
  if (!ext) return fileName.trim()
  const base = fileName.trim()
  if (!base) return `untitled${ext}`
  if (base.toLowerCase().endsWith(ext)) return base
  return `${base}${ext}`
}

/** Index where the filename stem ends (before the last extension). */
export function filenameStemSelectionEnd(fileName: string): number {
  const base = fileName.split(/[\\/]/).pop() ?? fileName
  const dot = base.lastIndexOf('.')
  if (dot <= 0) return base.length
  return dot
}

export function resolveFilePickerDestination({
  folder,
  explorer,
  mode,
  filename,
  accept,
}: {
  folder: TrustedFolder
  explorer: TrustedFolderExplorerState | null
  mode: 'open' | 'save'
  filename: string
  accept: string | undefined
}): TrustedFilePickerDestination | null {
  const selectedFile =
    explorer?.selectedKind === 'file' && explorer.selectedPath ? explorer.selectedPath : null
  const selectedName = selectedFile?.split(/[\\/]/).pop() ?? ''

  if (
    selectedFile &&
    (mode === 'open' || namesMatch(selectedName, withAcceptExtension(filename, accept)))
  ) {
    if (!fileMatchesAccept(selectedName, accept)) return null
    const relative = relativePathFromRoot(folder.path, selectedFile)
    return { alias: folder.alias, relativePath: relative, filename: selectedName }
  }
  if (mode === 'open') return null
  const dirRel = saveDirectoryRelative(folder, explorer, selectedFile)
  const file = withAcceptExtension(filename, accept)
  if (!file) return null
  if (!isAllFilesAccept(accept) && !fileMatchesAccept(file, accept)) return null
  const relativePath = dirRel ? `${dirRel.replace(/\/+$/, '')}/${file}` : file
  return { alias: folder.alias, relativePath, filename: file }
}

function namesMatch(left: string, right: string): boolean {
  return left.localeCompare(right, undefined, { sensitivity: 'accent' }) === 0
}

function saveDirectoryRelative(
  folder: TrustedFolder,
  explorer: TrustedFolderExplorerState | null,
  selectedFile: string | null
): string {
  if (selectedFile) {
    return posixDirname(relativePathFromRoot(folder.path, selectedFile))
  }
  if (explorer?.selectedKind === 'directory' && explorer.selectedPath) {
    return relativePathFromRoot(folder.path, explorer.selectedPath)
  }
  return explorer?.currentDir ?? ''
}
