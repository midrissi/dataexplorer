import { getTrustedFolders } from '~/lib/storage'
import { parseStandaloneFilesTemplate, resolveTrustedFile } from '~/lib/trusted-folders'

function isHttpUrl(value: string): boolean {
  return /^https?:\/\//i.test(value.trim())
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
  if (isHttpUrl(trimmed) || isFilesTemplateString(trimmed)) return false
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
  if (isHttpUrl(trimmed) || isFilesTemplateString(trimmed)) return true
  // dataInit CSV picture columns use `/RESOURCES/…` paths — rewrite + upload.
  return rewriteResourcePathToFilesTemplate(trimmed) != null
}

export type MaterializeEntityMediaOptions = {
  uploadFile: (file: File, isImage: boolean) => Promise<{ ID: string }>
  resolveFile?: (template: string) => Promise<File>
  fetchUrl?: (url: string) => Promise<Response>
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

/**
 * Turn image/blob template results (`{{$files…}}`, `/RESOURCES/…`, or faker URLs)
 * into `{ ID }` upload refs. Plain path strings that cannot be uploaded are
 * omitted — REST rejects assigning a path to picture/blob attributes.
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

  for (const attr of mediaAttrs) {
    const raw = out[attr.name]
    if (raw == null) continue
    if (typeof raw === 'object' && !Array.isArray(raw) && 'ID' in (raw as object)) continue
    if (typeof raw !== 'string') continue

    const text = raw.trim()
    if (!text) {
      delete out[attr.name]
      continue
    }

    const filesTemplate = rewriteResourcePathToFilesTemplate(text)
    const canUpload = isHttpUrl(text) || isFilesTemplateString(text) || filesTemplate != null

    if (!canUpload) {
      // e.g. relative path left in CSV — REST cannot assign paths to picture/blob.
      delete out[attr.name]
      continue
    }

    try {
      const file = isHttpUrl(text)
        ? await fileFromUrl(text, fetchUrl)
        : await resolveFile(filesTemplate ?? text)
      const result = await options.uploadFile(file, attr.type === 'image')
      out[attr.name] = { ID: result.ID }
    } catch {
      // Missing trusted-folder file (cars-transparent often not shipped) — skip photo.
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
