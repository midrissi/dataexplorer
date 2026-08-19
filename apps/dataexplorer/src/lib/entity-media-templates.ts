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
  return isHttpUrl(trimmed) || isFilesTemplateString(trimmed)
}

export type MaterializeEntityMediaOptions = {
  uploadFile: (file: File, isImage: boolean) => Promise<{ ID: string }>
  resolveFile?: (template: string) => Promise<File>
  fetchUrl?: (url: string) => Promise<Response>
}

/**
 * Turn image/blob template results (`{{$files…}}` or faker URLs) into `{ ID }` upload refs.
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
    if (!shouldMaterializeMediaValue(raw)) continue
    const text = (raw as string).trim()
    const file = isFilesTemplateString(text)
      ? await resolveFile(text)
      : await fileFromUrl(text, fetchUrl)
    const result = await options.uploadFile(file, attr.type === 'image')
    out[attr.name] = { ID: result.ID }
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
