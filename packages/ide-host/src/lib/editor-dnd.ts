/** Custom MIME for tab / explorer → editor-group drops. */
export const IDE_EDITOR_DRAG_MIME = 'application/x-4d-ide-editor'

const TEXT_PREFIX = '4d-ide-editor:'

export interface EditorDragPayload {
  path: string
  /** Present when dragging an open tab; omitted for explorer files. */
  sourceGroupId?: string
  languageId?: string
  label?: string
  editorId?: string | null
  isPinned?: boolean
}

export type EditorDropZone = 'left' | 'center' | 'right'

/** Edge fraction of a group that creates a split (VS Code–like). */
const SPLIT_EDGE_RATIO = 0.22

export function setEditorDragData(dataTransfer: DataTransfer, payload: EditorDragPayload): void {
  const json = JSON.stringify(payload)
  dataTransfer.setData(IDE_EDITOR_DRAG_MIME, json)
  dataTransfer.setData('text/plain', `${TEXT_PREFIX}${json}`)
  dataTransfer.effectAllowed = payload.sourceGroupId ? 'move' : 'copyMove'
}

export function isIdeEditorDrag(dataTransfer: DataTransfer): boolean {
  return Array.from(dataTransfer.types).includes(IDE_EDITOR_DRAG_MIME)
}

export function getEditorDragData(dataTransfer: DataTransfer): EditorDragPayload | null {
  const raw =
    dataTransfer.getData(IDE_EDITOR_DRAG_MIME) || dataTransfer.getData('text/plain') || ''
  if (!raw) return null
  const json = raw.startsWith(TEXT_PREFIX) ? raw.slice(TEXT_PREFIX.length) : raw
  try {
    const parsed = JSON.parse(json) as EditorDragPayload
    if (!parsed || typeof parsed.path !== 'string' || !parsed.path) return null
    return parsed
  } catch {
    return null
  }
}

export function resolveEditorDropZone(
  clientX: number,
  rect: DOMRect,
  canSplit: boolean
): EditorDropZone {
  if (!canSplit || rect.width <= 0) return 'center'
  const ratio = (clientX - rect.left) / rect.width
  if (ratio < SPLIT_EDGE_RATIO) return 'left'
  if (ratio > 1 - SPLIT_EDGE_RATIO) return 'right'
  return 'center'
}
