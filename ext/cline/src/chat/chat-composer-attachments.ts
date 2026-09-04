import type { ComposerAttachment } from './chat-types'

const IDE_EDITOR_DRAG_MIME = 'application/x-4d-ide-editor'
const IDE_EDITOR_TEXT_PREFIX = '4d-ide-editor:'

type IdeDragPayload = { path: string }

export const CLINE_VIRTUAL_ATTACH_PREFIX = '__cline-attach__/'

export const MAX_ATTACHMENT_BYTES = 1_500_000

const IMAGE_EXT_RE = /\.(png|jpe?g|gif|webp|bmp|svg)$/i

export function isVirtualAttachmentPath(path: string): boolean {
  return path.startsWith(CLINE_VIRTUAL_ATTACH_PREFIX)
}

export function isImageAttachment(
  item: Pick<ComposerAttachment, 'path' | 'content' | 'mimeType'>
): boolean {
  if (item.mimeType?.startsWith('image/')) return true
  if (item.content?.startsWith('data:image/')) return true
  return IMAGE_EXT_RE.test(item.path)
}

export function attachmentDisplayName(path: string): string {
  const base = path.split('/').pop() ?? path
  return isVirtualAttachmentPath(path) ? base : base
}

export function absoluteToProjectRelative(rootPath: string, absolutePath: string): string | null {
  const root = rootPath.replace(/\\/g, '/').replace(/\/+$/, '')
  const absolute = absolutePath.replace(/\\/g, '/')
  if (absolute === root) return ''
  const prefix = `${root}/`
  if (!absolute.startsWith(prefix)) return null
  return absolute.slice(prefix.length)
}

export function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result)
      else reject(new Error('Could not read file'))
    }
    reader.onerror = () => reject(reader.error ?? new Error('Could not read file'))
    reader.readAsDataURL(file)
  })
}

export async function attachmentFromFile(
  file: File,
  maxBytes = MAX_ATTACHMENT_BYTES
): Promise<ComposerAttachment> {
  if (file.size > maxBytes) {
    throw new Error(`File is too large (max ${Math.round(maxBytes / 1024 / 1024)} MB)`)
  }
  const name = file.name.trim() || `pasted-${Date.now()}`
  const path = `${CLINE_VIRTUAL_ATTACH_PREFIX}${name}`
  if (file.type.startsWith('image/') || IMAGE_EXT_RE.test(name)) {
    const content = await readFileAsDataUrl(file)
    return { path, content, mimeType: file.type || undefined, virtual: true }
  }
  const text = await file.text()
  return {
    path,
    content: text,
    mimeType: file.type || 'text/plain',
    virtual: true,
  }
}

export type DropAttachmentTarget = { kind: 'path'; path: string } | { kind: 'file'; file: File }

export function readIdeDragFromTransfer(dataTransfer: DataTransfer | null): IdeDragPayload | null {
  if (!dataTransfer) return null
  let raw = ''
  try {
    raw = dataTransfer.getData(IDE_EDITOR_DRAG_MIME) || dataTransfer.getData('text/plain') || ''
  } catch {
    return null
  }
  if (!raw) return null
  const json = raw.startsWith(IDE_EDITOR_TEXT_PREFIX)
    ? raw.slice(IDE_EDITOR_TEXT_PREFIX.length)
    : raw
  try {
    const parsed = JSON.parse(json) as { path?: string }
    if (!parsed?.path || typeof parsed.path !== 'string') return null
    return { path: parsed.path }
  } catch {
    return null
  }
}

export function collectDropAttachmentTargets(
  dataTransfer: DataTransfer | null,
  options?: { fallbackIdeDrag?: IdeDragPayload | null }
): DropAttachmentTarget[] {
  if (!dataTransfer) return []

  const out: DropAttachmentTarget[] = []
  const seenPaths = new Set<string>()

  const ide = readIdeDragFromTransfer(dataTransfer) ?? options?.fallbackIdeDrag ?? null
  if (ide?.path && !seenPaths.has(ide.path)) {
    seenPaths.add(ide.path)
    out.push({ kind: 'path', path: ide.path })
  }

  for (const file of dataTransfer.files) {
    if (file.size === 0 && !file.type && !file.name) continue
    out.push({ kind: 'file', file })
  }

  if (out.length > 0) return out

  const uriList = dataTransfer.getData('text/uri-list') || dataTransfer.getData('text/plain')
  for (const line of uriList.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    if (trimmed.startsWith('file://')) {
      try {
        const url = new URL(trimmed)
        const decoded = decodeURIComponent(url.pathname)
        const path =
          decoded.startsWith('/') && /^[A-Za-z]:/.test(decoded.slice(1))
            ? decoded.slice(1)
            : decoded
        if (path && !seenPaths.has(path)) {
          seenPaths.add(path)
          out.push({ kind: 'path', path })
        }
      } catch {
        /* ignore malformed uri */
      }
    }
  }

  return out
}

export function collectPasteFiles(dataTransfer: DataTransfer | null): File[] {
  if (!dataTransfer) return []
  const files: File[] = []

  if (dataTransfer.files.length > 0) {
    for (const file of dataTransfer.files) {
      files.push(file)
    }
    return files
  }

  for (const item of dataTransfer.items) {
    if (item.kind !== 'file') continue
    const file = item.getAsFile()
    if (file) files.push(file)
  }
  return files
}

export function isIdeEditorDrop(
  dataTransfer: DataTransfer | null,
  fallbackIdeDrag?: IdeDragPayload | null
): boolean {
  if (fallbackIdeDrag?.path) return true
  return readIdeDragFromTransfer(dataTransfer) != null
}

export function hasAttachableDrop(dataTransfer: DataTransfer | null): boolean {
  if (!dataTransfer) return false
  if (dataTransfer.files.length > 0) return true
  if (readIdeDragFromTransfer(dataTransfer)) return true
  const types = Array.from(dataTransfer.types)
  return types.includes('text/uri-list') || types.includes('Files')
}

export async function blobToDataUrl(blob: Blob): Promise<string> {
  return readFileAsDataUrl(blob)
}
