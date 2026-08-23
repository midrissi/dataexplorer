import type { TrustedFolderDirEntry, TrustedFolderStat } from './types'

const ENRICH_CONCURRENCY = 12

const inflightStats = new Map<string, Promise<TrustedFolderStat>>()

/** Share in-flight `stat` calls so explorer + preview + tree don't triple-hit the same path. */
export function coalesceStatPath(
  path: string,
  statPath: (path: string) => Promise<TrustedFolderStat>
): Promise<TrustedFolderStat> {
  const existing = inflightStats.get(path)
  if (existing) return existing
  const pending = statPath(path).finally(() => {
    if (inflightStats.get(path) === pending) inflightStats.delete(path)
  })
  inflightStats.set(path, pending)
  return pending
}

export function resetStatCoalesceForTests(): void {
  inflightStats.clear()
}

export type DirKindCounts = {
  folders: number
  files: number
}

export async function mapPool<T, R>(
  items: readonly T[],
  limit: number,
  mapper: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  if (items.length === 0) return []
  const out: R[] = new Array(items.length)
  let next = 0
  const worker = async () => {
    while (next < items.length) {
      const index = next
      next += 1
      const item = items[index]
      if (item === undefined) return
      out[index] = await mapper(item, index)
    }
  }
  const pool = Math.min(Math.max(1, limit), items.length)
  await Promise.all(Array.from({ length: pool }, () => worker()))
  return out
}

export function countDirKinds(entries: readonly TrustedFolderDirEntry[]): DirKindCounts {
  let folders = 0
  let files = 0
  for (const entry of entries) {
    if (entry.kind === 'directory') folders += 1
    else files += 1
  }
  return { folders, files }
}

export function sumKnownFileSizes(entries: readonly TrustedFolderDirEntry[]): number | null {
  let sum = 0
  let any = false
  for (const entry of entries) {
    if (entry.kind !== 'file' || typeof entry.size !== 'number') continue
    sum += entry.size
    any = true
  }
  return any ? sum : null
}

export function formatEntryMeta(
  entry: TrustedFolderDirEntry,
  t: (key: string, params?: Record<string, string | number>) => string,
  formatBytes: (bytes: number) => string
): string | null {
  if (entry.kind === 'directory') {
    if (entry.childCount == null) return null
    if (entry.childCount === 0) return t('trustedFolders.emptyFolderBadge')
    if (entry.childCount === 1) return t('trustedFolders.itemCountOne')
    return t('trustedFolders.itemCount', { count: entry.childCount })
  }
  if (typeof entry.size === 'number') return formatBytes(entry.size)
  return null
}

export function formatDirListingSummary(
  counts: DirKindCounts,
  t: (key: string, params?: Record<string, string | number>) => string,
  totalSize?: number | null
): string {
  const parts: string[] = []
  if (counts.folders > 0) {
    parts.push(
      counts.folders === 1
        ? t('trustedFolders.folderCountOne')
        : t('trustedFolders.folderCount', { count: counts.folders })
    )
  }
  if (counts.files > 0) {
    parts.push(
      counts.files === 1
        ? t('trustedFolders.fileCountOne')
        : t('trustedFolders.fileCount', { count: counts.files })
    )
  }
  if (typeof totalSize === 'number') {
    parts.push(formatSizeForSummary(totalSize))
  }
  return parts.join(' · ')
}

function formatSizeForSummary(bytes: number): string {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} GB`
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(1)} MB`
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${bytes} B`
}

export async function attachFileStats(
  entries: readonly TrustedFolderDirEntry[],
  statPath: (path: string) => Promise<TrustedFolderStat>
): Promise<TrustedFolderDirEntry[]> {
  const needStat = entries.filter((entry) => entry.kind === 'file' && entry.size == null)
  if (needStat.length === 0) return [...entries]

  const extras = await mapPool(needStat, ENRICH_CONCURRENCY, async (entry) => {
    try {
      // Bulk listing metadata — keep it off the Console. Per-file STAT rows
      // re-render the whole app and stall Tauri IPC (multi-second "STAT" times).
      const info = await coalesceStatPath(entry.path, statPath)
      return {
        path: entry.path,
        size: info.size,
        modifiedMs: info.modifiedMs ?? undefined,
        createdMs: info.createdMs ?? undefined,
        accessedMs: info.accessedMs ?? undefined,
      }
    } catch {
      return { path: entry.path }
    }
  })
  const byPath = new Map(extras.map((extra) => [extra.path, extra]))
  return entries.map((entry) => {
    const extra = byPath.get(entry.path)
    if (!extra || extra.size == null) return entry
    return {
      ...entry,
      size: extra.size,
      modifiedMs: extra.modifiedMs,
      createdMs: extra.createdMs,
      accessedMs: extra.accessedMs,
    }
  })
}

export function countItemsInFirstRow(container: HTMLElement | null): number {
  if (!container) return 1
  const items = [...container.querySelectorAll<HTMLElement>('[data-tf-path]')]
  const first = items[0]
  if (!first) return 1
  const top = first.getBoundingClientRect().top
  let count = 0
  for (const el of items) {
    if (Math.abs(el.getBoundingClientRect().top - top) > 4) break
    count += 1
  }
  return Math.max(1, count)
}
