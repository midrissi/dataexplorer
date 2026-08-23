import { mapWithConcurrency } from '~/lib/dataclass-counts'
import { getTrustedFolders } from '~/lib/storage'
import {
  isGlobPattern,
  parseStandaloneFilesTemplate,
  resolveTrustedFile,
} from '~/lib/trusted-folders'

/** Bounded in-flight `$upload` / trusted-file reads (I/O bound — not worker-CPU). */
export const MEDIA_UPLOAD_CONCURRENCY = 12

const DATA_IMAGE_URI_RE = /^data:image\/[a-z0-9.+-]+(?:;[^,]*)?,/i

function isHttpUrl(value: string): boolean {
  return /^https?:\/\//i.test(value.trim())
}

/** True for `data:image/…` values (e.g. `$faker.company.logo` letter-marks). */
export function isDataImageUri(value: string): boolean {
  return DATA_IMAGE_URI_RE.test(value.trim())
}

function extensionFromImageMime(mime: string): string {
  if (mime.toLowerCase().includes('svg')) return 'svg'
  return mime.split('/')[1]?.split('+')[0] || 'png'
}

/** Decode a `data:image/…` URI into a File for `$upload`. */
export function fileFromDataImageUri(uri: string): File {
  const trimmed = uri.trim()
  const comma = trimmed.indexOf(',')
  if (!trimmed.toLowerCase().startsWith('data:') || comma < 0) {
    throw new Error('Invalid data URI')
  }
  const header = trimmed.slice('data:'.length, comma)
  const payload = trimmed.slice(comma + 1)
  const parts = header.split(';')
  const mime = parts[0] || 'image/png'
  const isBase64 = parts.some((part) => part.toLowerCase() === 'base64')
  const bytes = isBase64
    ? Uint8Array.from(atob(payload), (char) => char.charCodeAt(0))
    : new TextEncoder().encode(decodeURIComponent(payload))
  return new File([bytes], `templated-media.${extensionFromImageMime(mime)}`, { type: mime })
}

function isFilesTemplateString(value: string): boolean {
  try {
    parseStandaloneFilesTemplate(value)
    return true
  } catch {
    return false
  }
}

/**
 * Map 4D resource paths from dataInit CSVs (`/RESOURCES/dataInit/…`) to a
 * trusted-folder template when the alias matches a configured folder.
 */
export function rewriteResourcePathToFilesTemplate(path: string): string | null {
  const trimmed = path.trim()
  const match = /^\/RESOURCES\/([A-Za-z_][A-Za-z0-9_]*)\/(.+)$/i.exec(trimmed)
  if (!match?.[1] || !match[2]) return null
  return `{{$files.${match[1]}/${match[2]}}}`
}

/** Paths / filenames that look like media on disk (not upload IDs or URLs). */
export function isLikelyMediaFilePath(value: string): boolean {
  const trimmed = value.trim()
  if (!trimmed) return false
  if (isHttpUrl(trimmed) || isFilesTemplateString(trimmed) || isDataImageUri(trimmed)) return false
  if (/^\/RESOURCES\//i.test(trimmed)) return true
  return /\.(png|jpe?g|gif|webp|bmp|svg|pdf|tiff?)$/i.test(trimmed)
}

function mediaFilename(url: string, contentType: string): string {
  try {
    const path = new URL(url).pathname
    const last = path.split('/').filter(Boolean).at(-1)
    if (last?.includes('.')) return last
  } catch {
    // ignore invalid URLs
  }
  const extension = contentType.split('/')[1]?.split('+')[0] || 'bin'
  return `templated-media.${extension}`
}

export function isEntityMediaAttrType(type: string): boolean {
  return type === 'image' || type === 'blob'
}

/** True when a resolved field still needs $upload before 4D will accept it. */
export function shouldMaterializeMediaValue(value: unknown): boolean {
  if (typeof value !== 'string') return false
  const trimmed = value.trim()
  if (!trimmed) return false
  if (isHttpUrl(trimmed) || isFilesTemplateString(trimmed) || isDataImageUri(trimmed)) return true
  // dataInit CSV picture columns use `/RESOURCES/…` paths — rewrite + upload.
  return rewriteResourcePathToFilesTemplate(trimmed) != null
}

/**
 * Shared file/URL resolve cache for a batch. Do **not** cache `$upload` IDs —
 * 4D picture refs are single-use per entity assignment.
 * Random `$files` globs / folder picks are not cached (each entity needs a new file).
 */
export type MediaFileCache = Map<string, Promise<File | null>>

/** Cache stable paths/URLs only — not `{{$files.alias}}` or glob picks. */
export function mediaResolveCacheKey(source: string): string | null {
  try {
    const ref = parseStandaloneFilesTemplate(source)
    if (!ref.relativePath || isGlobPattern(ref.relativePath)) return null
  } catch {
    // HTTP / data URI / rewritten path
  }
  return source
}

export type MaterializeEntityMediaOptions = {
  uploadFile: (file: File, isImage: boolean) => Promise<{ ID: string }>
  resolveFile?: (template: string) => Promise<File>
  fetchUrl?: (url: string) => Promise<Response>
  /** Deduplicate disk/URL reads by source path (uploads stay per-entity). */
  fileCache?: MediaFileCache
}

/** Drop image/blob path strings that would need upload (used when skipMedia). */
export function omitUnresolvedMediaFields(
  data: Record<string, unknown>,
  attributes: ReadonlyArray<{ name: string; type: string }>
): Record<string, unknown> {
  const mediaAttrs = attributes.filter((attr) => isEntityMediaAttrType(attr.type))
  if (mediaAttrs.length === 0) return data
  const out: Record<string, unknown> = { ...data }
  for (const attr of mediaAttrs) {
    const raw = out[attr.name]
    if (raw == null) continue
    if (typeof raw === 'object' && !Array.isArray(raw) && 'ID' in (raw as object)) continue
    if (typeof raw === 'string' && shouldMaterializeMediaValue(raw)) {
      delete out[attr.name]
    }
  }
  return out
}

async function fileFromUrl(
  url: string,
  fetchUrl: (url: string) => Promise<Response>
): Promise<File> {
  const response = await fetchUrl(url)
  if (!response.ok) throw new Error(`Could not fetch generated file: ${response.status}`)
  const blob = await response.blob()
  const contentType =
    blob.type || response.headers.get('content-type') || 'application/octet-stream'
  return new File([blob], mediaFilename(url, contentType), { type: contentType })
}

/** Clone so each `$upload` body is independent if the runtime consumes the blob. */
function cloneFile(file: File): File {
  return new File([file], file.name, { type: file.type, lastModified: file.lastModified })
}

async function resolveMediaFile(
  text: string,
  options: {
    resolveFile: (template: string) => Promise<File>
    fetchUrl: (url: string) => Promise<Response>
    fileCache?: MediaFileCache
  }
): Promise<File | null> {
  const filesTemplate = rewriteResourcePathToFilesTemplate(text)
  const canUpload =
    isHttpUrl(text) || isFilesTemplateString(text) || isDataImageUri(text) || filesTemplate != null
  if (!canUpload) return null

  const resolvedSource = filesTemplate ?? text
  const cacheKey = mediaResolveCacheKey(resolvedSource)
  const cache = options.fileCache
  if (cacheKey) {
    const existing = cache?.get(cacheKey)
    if (existing) return existing
  }

  const pending = (async (): Promise<File | null> => {
    try {
      if (isDataImageUri(text)) return fileFromDataImageUri(text)
      return isHttpUrl(text)
        ? await fileFromUrl(text, options.fetchUrl)
        : await options.resolveFile(resolvedSource)
    } catch {
      return null
    }
  })()
  if (cache && cacheKey) cache.set(cacheKey, pending)
  return pending
}

async function materializeOneMediaValue(
  text: string,
  isImage: boolean,
  options: {
    uploadFile: (file: File, isImage: boolean) => Promise<{ ID: string }>
    resolveFile: (template: string) => Promise<File>
    fetchUrl: (url: string) => Promise<Response>
    fileCache?: MediaFileCache
  }
): Promise<{ ID: string } | null> {
  try {
    const file = await resolveMediaFile(text, options)
    if (!file) return null
    // Fresh `$upload` every time — 4D consumes the picture ref on assign.
    const result = await options.uploadFile(cloneFile(file), isImage)
    return { ID: result.ID }
  } catch {
    // Missing trusted-folder file (cars-transparent often not shipped) — skip photo.
    return null
  }
}

/**
 * Turn image/blob template results (`{{$files…}}`, `/RESOURCES/…`, faker URLs,
 * or `data:image/…` URIs) into `{ ID }` upload refs. Plain path strings that cannot be uploaded are
 * omitted — REST rejects assigning a path to picture/blob attributes.
 *
 * Media attributes on one entity are resolved in parallel; pass `fileCache` to
 * dedupe disk/URL reads across a batch (never reuse `$upload` IDs).
 */
export async function materializeEntityMediaFields(
  data: Record<string, unknown>,
  attributes: ReadonlyArray<{ name: string; type: string }>,
  options: MaterializeEntityMediaOptions
): Promise<Record<string, unknown>> {
  const mediaAttrs = attributes.filter((attr) => isEntityMediaAttrType(attr.type))
  if (mediaAttrs.length === 0) return data

  const resolveFile =
    options.resolveFile ?? ((template: string) => resolveTrustedFile(template, getTrustedFolders()))
  const fetchUrl = options.fetchUrl ?? ((url: string) => fetch(url))
  const out: Record<string, unknown> = { ...data }

  const jobs = mediaAttrs.flatMap((attr) => {
    const raw = out[attr.name]
    if (raw == null) return []
    if (typeof raw === 'object' && !Array.isArray(raw) && 'ID' in (raw as object)) return []
    if (typeof raw !== 'string') return []
    const text = raw.trim()
    if (!text) {
      delete out[attr.name]
      return []
    }
    return [{ attr, text }]
  })

  await Promise.all(
    jobs.map(async ({ attr, text }) => {
      const id = await materializeOneMediaValue(text, attr.type === 'image', {
        uploadFile: options.uploadFile,
        resolveFile,
        fetchUrl,
        fileCache: options.fileCache,
      })
      if (id) out[attr.name] = id
      else delete out[attr.name]
    })
  )

  return out
}

/**
 * Materialize media for many entities with bounded concurrency.
 * Shared `fileCache` avoids re-reading the same concrete path; random `$files`
 * templates still resolve per entity. Each entity gets its own `$upload` ID.
 * Prefer chunked upload→assign (`CREATE_ENTITIES_MEDIA_CHUNK`) so refs stay
 * within timeout.
 */
export async function materializeEntitiesMediaFields(
  entities: Record<string, unknown>[],
  attributes: ReadonlyArray<{ name: string; type: string }>,
  options: MaterializeEntityMediaOptions & {
    concurrency?: number
    onPrepared?: (done: number, total: number) => void
  }
): Promise<Record<string, unknown>[]> {
  if (entities.length === 0) return []
  const fileCache = options.fileCache ?? new Map()
  const concurrency = options.concurrency ?? MEDIA_UPLOAD_CONCURRENCY
  const total = entities.length
  let done = 0
  return mapWithConcurrency(entities, concurrency, async (entity) => {
    const prepared = await materializeEntityMediaFields(entity, attributes, {
      ...options,
      fileCache,
    })
    done += 1
    options.onPrepared?.(done, total)
    return prepared
  })
}
