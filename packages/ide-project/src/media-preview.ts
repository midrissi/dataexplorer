/** Extensions opened as binary preview (never read/written as UTF-8 text). */
const BINARY_PREVIEW_EXTENSIONS = new Set([
  'png',
  'jpg',
  'jpeg',
  'gif',
  'webp',
  'bmp',
  'ico',
  'svg',
  'tif',
  'tiff',
  'avif',
  'pdf',
])

/** Extensions that use a dedicated preview editor but load as text. */
const TEXT_PREVIEW_EXTENSIONS = new Set(['csv', 'tsv'])

const MIME_BY_EXT: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  bmp: 'image/bmp',
  ico: 'image/x-icon',
  svg: 'image/svg+xml',
  tif: 'image/tiff',
  tiff: 'image/tiff',
  avif: 'image/avif',
  pdf: 'application/pdf',
}

export function fileExtLower(path: string): string {
  const normalized = path.replace(/\\/g, '/')
  const base = normalized.slice(normalized.lastIndexOf('/') + 1)
  const dot = base.lastIndexOf('.')
  if (dot <= 0 || dot === base.length - 1) return ''
  return base.slice(dot + 1).toLowerCase()
}

export function isBinaryPreviewPath(path: string): boolean {
  return BINARY_PREVIEW_EXTENSIONS.has(fileExtLower(path))
}

export function isTextPreviewPath(path: string): boolean {
  return TEXT_PREVIEW_EXTENSIONS.has(fileExtLower(path))
}

export function isImagePreviewPath(path: string): boolean {
  const ext = fileExtLower(path)
  return BINARY_PREVIEW_EXTENSIONS.has(ext) && ext !== 'pdf'
}

export function isPdfPreviewPath(path: string): boolean {
  return fileExtLower(path) === 'pdf'
}

/** MIME type for binary preview paths (blob URLs / object URLs). */
export function mimeTypeForPath(path: string): string {
  return MIME_BY_EXT[fileExtLower(path)] ?? 'application/octet-stream'
}
