import { coalesceStatPath } from './dir-summary'
import { bytesToFile, contentTypeFromFileName, fileExtension } from './file-meta'
import { getTrustedFolderFsAPI } from './fs-api'
import { isGlobPattern, matchGlob } from './glob'
import { withTrustedFileIoLog } from './log-io'
import { parseStandaloneFilesTemplate } from './parse'
import {
  isPathInsideRoot,
  joinTrustedPath,
  relativePathFromRoot,
  sortTrustedDirEntries,
  splitSafeRelativePath,
} from './path'
import { readTrustedFileBytesCached } from './read-cache'
import type {
  FilesTemplateRef,
  TrustedFolder,
  TrustedFolderDirEntry,
  TrustedFolderStat,
} from './types'
import { TrustedFolderError } from './types'

const MAX_LISTED_FILES = 10_000

function pickRandomIndex(length: number): number {
  if (length <= 1) return 0
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1)
    crypto.getRandomValues(buf)
    return buf[0] % length
  }
  return Math.floor(Math.random() * length)
}

function matchesExt(fileName: string, extensions: readonly string[]): boolean {
  if (extensions.length === 0) return true
  return extensions.includes(fileExtension(fileName))
}

export async function listTrustedDir(
  path: string,
  options?: { log?: boolean }
): Promise<TrustedFolderDirEntry[]> {
  const run = async () => {
    const fs = getTrustedFolderFsAPI()
    if (!fs) {
      throw new TrustedFolderError('unavailable', 'Trusted folders require the desktop app')
    }
    try {
      return await fs.listDir(path)
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      if (/scope|forbidden|not allowed|denied/i.test(message)) {
        throw new TrustedFolderError(
          'outside-scope',
          'Folder is outside the allowed filesystem (Home, Desktop, Documents, Downloads)'
        )
      }
      throw err
    }
  }
  if (options?.log === false) return run()
  return withTrustedFileIoLog('LIST', path, run, (entries) => ({ itemCount: entries.length }))
}

export async function statTrustedPath(path: string): Promise<TrustedFolderStat> {
  const fs = getTrustedFolderFsAPI()
  const statPath = fs?.statPath
  if (!statPath) {
    throw new TrustedFolderError('unavailable', 'Trusted folders require the desktop app')
  }
  return withTrustedFileIoLog(
    'STAT',
    path,
    () => coalesceStatPath(path, statPath),
    (info) => ({
      sizeBytes: info.size,
    })
  )
}

const listingCache = new Map<string, string[]>()
const inflightListings = new Map<string, Promise<string[]>>()

function listingCacheKey(root: string, recursive: boolean, extensions: readonly string[]): string {
  return `${root}\0${recursive ? '1' : '0'}\0${extensions.join(',')}`
}

/** Drop cached glob/folder walks after a write/delete (or in tests). */
export function invalidateTrustedListingCache(): void {
  listingCache.clear()
  inflightListings.clear()
}

async function collectFilesUncached(
  root: string,
  recursive: boolean,
  extensions: readonly string[]
): Promise<string[]> {
  const files: string[] = []
  const queue = [root]
  while (queue.length > 0) {
    const dir = queue.shift()
    if (!dir) break
    let entries: TrustedFolderDirEntry[]
    try {
      entries = await listTrustedDir(dir, { log: false })
    } catch (err) {
      if (dir === root) throw err
      continue
    }
    const sorted = sortTrustedDirEntries(entries)
    for (const entry of sorted) {
      if (!isPathInsideRoot(root, entry.path)) continue
      if (entry.kind === 'directory') {
        if (recursive) queue.push(entry.path)
        continue
      }
      if (!matchesExt(entry.name, extensions)) continue
      files.push(entry.path)
      if (files.length >= MAX_LISTED_FILES) return files
    }
  }
  return files
}

async function collectFiles(
  root: string,
  recursive: boolean,
  extensions: readonly string[]
): Promise<string[]> {
  const key = listingCacheKey(root, recursive, extensions)
  const cached = listingCache.get(key)
  if (cached) return cached
  const pending = inflightListings.get(key)
  if (pending) return pending
  const promise = collectFilesUncached(root, recursive, extensions).then((files) => {
    listingCache.set(key, files)
    return files
  })
  inflightListings.set(key, promise)
  try {
    return await promise
  } finally {
    if (inflightListings.get(key) === promise) inflightListings.delete(key)
  }
}

async function readTrustedFile(absolutePath: string, root: string): Promise<File> {
  if (!isPathInsideRoot(root, absolutePath)) {
    throw new TrustedFolderError('invalid-path', 'Path must stay inside the trusted folder')
  }
  try {
    const result = await readTrustedFileBytesCached(absolutePath)
    const name = result.name || absolutePath.split(/[\\/]/).pop() || 'file'
    return bytesToFile(name, result.bytes, result.mime || contentTypeFromFileName(name))
  } catch (err) {
    if (err instanceof TrustedFolderError) throw err
    const message = err instanceof Error ? err.message : String(err)
    if (/scope|forbidden|not allowed|denied/i.test(message)) {
      throw new TrustedFolderError(
        'outside-scope',
        'Folder is outside the allowed filesystem (Home, Desktop, Documents, Downloads)'
      )
    }
    throw new TrustedFolderError('missing-file', `Could not read file: ${absolutePath}`)
  }
}

export function findTrustedFolder(
  folders: readonly TrustedFolder[],
  alias: string
): TrustedFolder | undefined {
  return folders.find((folder) => folder.alias.trim() === alias)
}

export async function resolveFilesTemplateRef(
  ref: FilesTemplateRef,
  folders: readonly TrustedFolder[]
): Promise<File> {
  const folder = findTrustedFolder(folders, ref.alias)
  if (!folder) {
    throw new TrustedFolderError('missing-folder', `Unknown trusted folder "${ref.alias}"`)
  }
  const recursive = ref.recursive ?? folder.recursive
  if (ref.relativePath) {
    if (isGlobPattern(ref.relativePath)) {
      splitSafeRelativePath(ref.relativePath)
      const listed = await collectFiles(folder.path, true, ref.extensions)
      const matched = listed.filter((absolute) =>
        matchGlob(relativePathFromRoot(folder.path, absolute), ref.relativePath ?? '')
      )
      if (matched.length === 0) {
        throw new TrustedFolderError('empty', `No matching files in trusted folder "${ref.alias}"`)
      }
      const chosen = matched[pickRandomIndex(matched.length)] ?? matched[0]
      return readTrustedFile(chosen, folder.path)
    }
    const absolute = joinTrustedPath(folder.path, ref.relativePath)
    return readTrustedFile(absolute, folder.path)
  }
  const files = await collectFiles(folder.path, recursive, ref.extensions)
  if (files.length === 0) {
    throw new TrustedFolderError('empty', `No matching files in trusted folder "${ref.alias}"`)
  }
  const chosen = files[pickRandomIndex(files.length)] ?? files[0]
  return readTrustedFile(chosen, folder.path)
}

export async function resolveTrustedFile(
  template: string,
  folders: readonly TrustedFolder[]
): Promise<File> {
  const ref = parseStandaloneFilesTemplate(template)
  return resolveFilesTemplateRef(ref, folders)
}

export async function resolveRandomFileFromFolder(
  folder: TrustedFolder,
  options?: { extensions?: readonly string[] }
): Promise<File> {
  return resolveFilesTemplateRef(
    {
      alias: folder.alias,
      relativePath: null,
      extensions: options?.extensions ? [...options.extensions] : [],
      recursive: folder.recursive,
    },
    [folder]
  )
}
