/** Custom MIME for tab / explorer → editor-group drops (best-effort; WebKit may ignore). */
export const IDE_EDITOR_DRAG_MIME = 'application/x-4d-ide-editor'

const TEXT_PREFIX = '4d-ide-editor:'
const DRAG_ROOT_CLASS = 'ide-editor-dragging'

export interface EditorDragPayload {
  path: string
  /** Present when dragging an open tab; omitted for explorer files. */
  sourceGroupId?: string
  languageId?: string
  label?: string
  editorId?: string | null
  isPinned?: boolean
}

export type EditorDropZone = 'left' | 'right' | 'top' | 'bottom' | 'center'

/** Edge band as a fraction of the shorter side — VS Code–like. */
const SPLIT_EDGE_RATIO = 0.25

/** In-memory session — WebKit/Tauri often cannot read custom DataTransfer types on drop. */
let activeDrag: EditorDragPayload | null = null
let shiftHeld = false
const sessionListeners = new Set<() => void>()

function notifySessionListeners() {
  for (const listener of sessionListeners) listener()
}

function onKeyDown(event: KeyboardEvent) {
  if (event.key === 'Shift') {
    shiftHeld = true
    notifySessionListeners()
  }
}

function onKeyUp(event: KeyboardEvent) {
  if (event.key === 'Shift') {
    shiftHeld = false
    notifySessionListeners()
  }
}

function onSelectStart(event: Event) {
  if (activeDrag) event.preventDefault()
}

function attachDragGuards() {
  if (typeof document === 'undefined') return
  document.documentElement.classList.add(DRAG_ROOT_CLASS)
  window.addEventListener('keydown', onKeyDown, true)
  window.addEventListener('keyup', onKeyUp, true)
  document.addEventListener('selectstart', onSelectStart, true)
}

function detachDragGuards() {
  if (typeof document === 'undefined') return
  document.documentElement.classList.remove(DRAG_ROOT_CLASS)
  window.removeEventListener('keydown', onKeyDown, true)
  window.removeEventListener('keyup', onKeyUp, true)
  document.removeEventListener('selectstart', onSelectStart, true)
  shiftHeld = false
}

export function subscribeEditorDragSession(listener: () => void): () => void {
  sessionListeners.add(listener)
  return () => {
    sessionListeners.delete(listener)
  }
}

export function peekEditorDrag(): EditorDragPayload | null {
  return activeDrag
}

export function isEditorDragShiftHeld(): boolean {
  return shiftHeld
}

export function beginEditorDrag(payload: EditorDragPayload, dataTransfer?: DataTransfer): void {
  activeDrag = payload
  shiftHeld = false
  if (dataTransfer) {
    const json = JSON.stringify(payload)
    try {
      dataTransfer.setData(IDE_EDITOR_DRAG_MIME, json)
    } catch {
      /* some WebViews reject custom MIME types */
    }
    try {
      dataTransfer.setData('text/plain', `${TEXT_PREFIX}${json}`)
    } catch {
      /* ignore */
    }
    dataTransfer.effectAllowed = payload.sourceGroupId ? 'move' : 'copyMove'
  }
  attachDragGuards()
  notifySessionListeners()
}

export function endEditorDrag(): void {
  if (!activeDrag) {
    detachDragGuards()
    return
  }
  activeDrag = null
  detachDragGuards()
  notifySessionListeners()
}

export function setEditorDragData(dataTransfer: DataTransfer, payload: EditorDragPayload): void {
  beginEditorDrag(payload, dataTransfer)
}

export function isIdeEditorDrag(dataTransfer?: DataTransfer | null): boolean {
  if (activeDrag) return true
  if (!dataTransfer) return false
  return Array.from(dataTransfer.types).includes(IDE_EDITOR_DRAG_MIME)
}

export function getEditorDragData(dataTransfer?: DataTransfer | null): EditorDragPayload | null {
  if (activeDrag) return activeDrag
  if (!dataTransfer) return null
  let raw = ''
  try {
    raw = dataTransfer.getData(IDE_EDITOR_DRAG_MIME) || dataTransfer.getData('text/plain') || ''
  } catch {
    return null
  }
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

/**
 * VS Code–style zones: center opens in group; edges split.
 * Hold Shift to force the full-group (center) target.
 */
export function resolveEditorDropZone(
  clientX: number,
  clientY: number,
  rect: DOMRect,
  canSplit: boolean,
  options?: { forceCenter?: boolean }
): EditorDropZone {
  if (!canSplit || options?.forceCenter || shiftHeld || rect.width <= 0 || rect.height <= 0) {
    return 'center'
  }

  const x = (clientX - rect.left) / rect.width
  const y = (clientY - rect.top) / rect.height
  const distLeft = x
  const distRight = 1 - x
  const distTop = y
  const distBottom = 1 - y
  const nearest = Math.min(distLeft, distRight, distTop, distBottom)

  if (nearest > SPLIT_EDGE_RATIO) return 'center'
  if (nearest === distLeft) return 'left'
  if (nearest === distRight) return 'right'
  if (nearest === distTop) return 'top'
  return 'bottom'
}

/**
 * Which drop overlay to paint for a group under the pointer.
 * - Different group / explorer file → always show the resolved zone.
 * - Same group tab strip → none (reorder indicators only).
 * - Same group body center → none (no-op move); edge zones still show for splits.
 */
export function visibleEditorDropZone(options: {
  zone: EditorDropZone
  groupId: string
  sourceGroupId?: string
  overTabBar: boolean
}): EditorDropZone | null {
  const { zone, groupId, sourceGroupId, overTabBar } = options
  if (!sourceGroupId) return zone
  if (sourceGroupId === groupId && overTabBar) return null
  if (sourceGroupId === groupId && zone === 'center') return null
  return zone
}
