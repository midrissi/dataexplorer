import { getTrustedFolderFsAPI } from './fs-api'
import { isTrustedFileIoLogSuppressed, withTrustedFileIoLog } from './log-io'
import type { TrustedFolderFileBytes } from './types'
import { TrustedFolderError } from './types'

const MAX_CACHED_READS = 64

const cache = new Map<string, TrustedFolderFileBytes>()
const inflight = new Map<string, Promise<TrustedFolderFileBytes>>()

function remember(path: string, result: TrustedFolderFileBytes): TrustedFolderFileBytes {
  if (cache.size >= MAX_CACHED_READS && !cache.has(path)) {
    const oldest = cache.keys().next().value
    if (oldest) cache.delete(oldest)
  }
  cache.delete(path)
  cache.set(path, result)
  return result
}

export function invalidateTrustedFileReadCache(path?: string): void {
  if (path) {
    cache.delete(path)
    return
  }
  cache.clear()
}

async function readFromDisk(path: string): Promise<TrustedFolderFileBytes> {
  const fs = getTrustedFolderFsAPI()
  if (!fs) {
    throw new TrustedFolderError('unavailable', 'Trusted folders require the desktop app')
  }
  return fs.readFile(path)
}

/** Read file bytes, coalescing in-flight work and caching successful results. Logs the first miss. */
export async function readTrustedFileBytesCached(
  path: string,
  options?: { log?: boolean }
): Promise<TrustedFolderFileBytes> {
  const pending = inflight.get(path)
  if (pending) return pending

  const skipCache = isTrustedFileIoLogSuppressed()
  if (!skipCache) {
    const hit = cache.get(path)
    if (hit) return hit
  }

  const log = options?.log !== false && !skipCache
  const promise = (
    log
      ? withTrustedFileIoLog(
          'READ',
          path,
          () => readFromDisk(path),
          (result) => ({
            sizeBytes: result.bytes.byteLength,
            mime: result.mime,
          })
        )
      : readFromDisk(path)
  )
    .then((result) => remember(path, result))
    .finally(() => {
      inflight.delete(path)
    })

  inflight.set(path, promise)
  return promise
}

export function resetTrustedFileReadCacheForTests(): void {
  cache.clear()
  inflight.clear()
}
