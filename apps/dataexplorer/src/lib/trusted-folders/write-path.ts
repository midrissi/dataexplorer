import { getTrustedFolderFsAPI, type TrustedFolderFsAPI } from './fs-api'
import { withTrustedFileIoLog } from './log-io'
import { isPathInsideRoot, joinTrustedPath } from './path'
import { invalidateTrustedFileReadCache } from './read-cache'
import { invalidateTrustedListingCache } from './resolve-file'
import type { TrustedFolder } from './types'
import { TrustedFolderError } from './types'

/** Longest matching trusted-folder root that contains `absolutePath`. */
export function findTrustedFolderForPath(
  folders: readonly TrustedFolder[],
  absolutePath: string
): TrustedFolder | undefined {
  let best: TrustedFolder | undefined
  for (const folder of folders) {
    if (!isPathInsideRoot(folder.path, absolutePath)) continue
    if (!best || folder.path.length > best.path.length) best = folder
  }
  return best
}

function requireWriteFn(): NonNullable<TrustedFolderFsAPI['writeFile']> {
  const fs = getTrustedFolderFsAPI()
  if (!fs?.writeFile) {
    throw new TrustedFolderError('unavailable', 'Trusted folders require the desktop app')
  }
  return fs.writeFile.bind(fs)
}

function requireRemoveFn(): NonNullable<TrustedFolderFsAPI['removeFile']> {
  const fs = getTrustedFolderFsAPI()
  if (!fs?.removeFile) {
    throw new TrustedFolderError('unavailable', 'Trusted folders require the desktop app')
  }
  return fs.removeFile.bind(fs)
}

function assertInsideTrustedFolder(
  folders: readonly TrustedFolder[],
  absolutePath: string
): TrustedFolder {
  const folder = findTrustedFolderForPath(folders, absolutePath)
  if (!folder) {
    throw new TrustedFolderError('invalid-path', 'Path must stay inside a trusted folder')
  }
  if (!isPathInsideRoot(folder.path, absolutePath)) {
    throw new TrustedFolderError('invalid-path', 'Path must stay inside the trusted folder')
  }
  return folder
}

export function resolveTrustedWritePath(
  folders: readonly TrustedFolder[],
  alias: string,
  relativePath: string
): { folder: TrustedFolder; absolutePath: string } {
  const folder = folders.find((item) => item.alias.trim() === alias)
  if (!folder) {
    throw new TrustedFolderError('missing-folder', `Unknown trusted folder "${alias}"`)
  }
  const absolutePath = joinTrustedPath(folder.path, relativePath)
  assertInsideTrustedFolder([folder], absolutePath)
  return { folder, absolutePath }
}

async function mapWriteError(err: unknown, absolutePath: string): Promise<never> {
  if (err instanceof TrustedFolderError) throw err
  const message = err instanceof Error ? err.message : String(err)
  if (/scope|forbidden|not allowed|denied|path not allowed/i.test(message)) {
    throw new TrustedFolderError(
      'outside-scope',
      'Folder is outside the allowed filesystem (Home, Desktop, Documents, Downloads)'
    )
  }
  throw new TrustedFolderError('missing-file', `Could not write file: ${absolutePath}`)
}

export async function writeTrustedPath(
  absolutePath: string,
  bytes: Uint8Array,
  folders: readonly TrustedFolder[]
): Promise<void> {
  assertInsideTrustedFolder(folders, absolutePath)
  await withTrustedFileIoLog(
    'WRITE',
    absolutePath,
    async () => {
      const writeFile = requireWriteFn()
      try {
        await writeFile(absolutePath, bytes)
        invalidateTrustedFileReadCache(absolutePath)
        invalidateTrustedListingCache()
      } catch (err) {
        await mapWriteError(err, absolutePath)
      }
    },
    () => ({ sizeBytes: bytes.byteLength })
  )
}

export async function removeTrustedPath(
  absolutePath: string,
  folders: readonly TrustedFolder[]
): Promise<void> {
  assertInsideTrustedFolder(folders, absolutePath)
  await withTrustedFileIoLog('DELETE', absolutePath, async () => {
    const removeFile = requireRemoveFn()
    try {
      await removeFile(absolutePath)
      invalidateTrustedFileReadCache(absolutePath)
      invalidateTrustedListingCache()
    } catch (err) {
      if (err instanceof TrustedFolderError) throw err
      const message = err instanceof Error ? err.message : String(err)
      if (/scope|forbidden|not allowed|denied|path not allowed/i.test(message)) {
        throw new TrustedFolderError(
          'outside-scope',
          'Folder is outside the allowed filesystem (Home, Desktop, Documents, Downloads)'
        )
      }
      throw new TrustedFolderError('missing-file', `Could not delete file: ${absolutePath}`)
    }
  })
}

export async function trustedPathExists(
  absolutePath: string,
  folders: readonly TrustedFolder[]
): Promise<boolean> {
  assertInsideTrustedFolder(folders, absolutePath)
  const fs = getTrustedFolderFsAPI()
  if (!fs?.statPath) return false
  try {
    const stat = await fs.statPath(absolutePath)
    return !stat.isDirectory
  } catch {
    return false
  }
}
