type CacheEntry = {
  url: string
  refs: number
}

const cache = new Map<string, CacheEntry>()
const inflight = new Map<string, Promise<string>>()
const pendingRevoke = new Map<string, ReturnType<typeof setTimeout>>()

function cancelPendingRevoke(path: string) {
  const timer = pendingRevoke.get(path)
  if (timer == null) return
  clearTimeout(timer)
  pendingRevoke.delete(path)
}

export function peekPreviewObjectUrl(path: string): string | null {
  return cache.get(path)?.url ?? null
}

export function retainPreviewObjectUrl(path: string) {
  const entry = cache.get(path)
  if (!entry) return
  cancelPendingRevoke(path)
  entry.refs += 1
}

export function releasePreviewObjectUrl(path: string) {
  const entry = cache.get(path)
  if (!entry) return
  entry.refs = Math.max(0, entry.refs - 1)
  if (entry.refs > 0) return
  cancelPendingRevoke(path)
  pendingRevoke.set(
    path,
    setTimeout(() => {
      pendingRevoke.delete(path)
      const current = cache.get(path)
      if (!current || current.refs > 0) return
      URL.revokeObjectURL(current.url)
      cache.delete(path)
    }, 0)
  )
}

export async function loadPreviewObjectUrl(
  path: string,
  loader: () => Promise<Blob>
): Promise<string> {
  const cached = cache.get(path)
  if (cached) return cached.url
  const pending = inflight.get(path)
  if (pending) return pending

  const promise = loader()
    .then((blob) => {
      const existing = cache.get(path)
      if (existing) return existing.url
      const url = URL.createObjectURL(blob)
      cache.set(path, { url, refs: 0 })
      return url
    })
    .finally(() => {
      inflight.delete(path)
    })

  inflight.set(path, promise)
  return promise
}

export function resetPreviewObjectUrlCache() {
  for (const timer of pendingRevoke.values()) clearTimeout(timer)
  pendingRevoke.clear()
  inflight.clear()
  for (const entry of cache.values()) URL.revokeObjectURL(entry.url)
  cache.clear()
}
