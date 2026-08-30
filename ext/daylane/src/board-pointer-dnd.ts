/** Pointer-based board DnD — HTML5 dragover/drop does not fire in Tauri WKWebView. */

export type BoardPointerDrag = { kind: 'note'; id: string } | { kind: 'list'; id: string }

export type BoardNoteDropTarget = { listId: string; index: number }
export type BoardListDropTarget = { index: number }

const DRAG_ROOT_CLASS = 'daylane-pointer-dragging'
const LIST_ATTR = 'data-daylane-list-id'
const NOTE_ATTR = 'data-daylane-note-id'
const STYLE_ID = 'daylane-pointer-dnd-style'

let active: BoardPointerDrag | null = null
let hoverListId: string | null = null
let hoverNoteIndex: number | null = null
let hoverListIndex: number | null = null
let pointerX = 0
let pointerY = 0
const listeners = new Set<() => void>()

function notify() {
  for (const listener of listeners) listener()
}

function onSelectStart(event: Event) {
  if (active) event.preventDefault()
}

function clearTextSelection() {
  try {
    window.getSelection()?.removeAllRanges()
  } catch {
    /* ignore */
  }
}

function ensureDragStyles() {
  if (typeof document === 'undefined') return
  if (document.getElementById(STYLE_ID)) return
  const style = document.createElement('style')
  style.id = STYLE_ID
  style.textContent = `
html.${DRAG_ROOT_CLASS},
html.${DRAG_ROOT_CLASS} * {
  user-select: none !important;
  -webkit-user-select: none !important;
  cursor: grabbing !important;
}
`
  document.head.appendChild(style)
}

function attachDragGuards() {
  if (typeof document === 'undefined') return
  ensureDragStyles()
  document.documentElement.classList.add(DRAG_ROOT_CLASS)
  document.addEventListener('selectstart', onSelectStart, true)
  clearTextSelection()
}

function detachDragGuards() {
  if (typeof document === 'undefined') return
  document.documentElement.classList.remove(DRAG_ROOT_CLASS)
  document.removeEventListener('selectstart', onSelectStart, true)
}

export function subscribeBoardPointerDrag(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function peekBoardPointerDrag(): BoardPointerDrag | null {
  return active
}

export function peekBoardPointerHoverListId(): string | null {
  return hoverListId
}

export function peekBoardPointerHoverNoteIndex(): number | null {
  return hoverNoteIndex
}

export function peekBoardPointerHoverListIndex(): number | null {
  return hoverListIndex
}

export function peekBoardPointerPosition(): { x: number; y: number } {
  return { x: pointerX, y: pointerY }
}

export function setBoardPointerPosition(x: number, y: number): void {
  pointerX = x
  pointerY = y
}

export function beginBoardPointerDrag(
  next: BoardPointerDrag,
  clientX?: number,
  clientY?: number
): void {
  active = next
  hoverListId = null
  hoverNoteIndex = null
  hoverListIndex = null
  if (typeof clientX === 'number') pointerX = clientX
  if (typeof clientY === 'number') pointerY = clientY
  attachDragGuards()
  notify()
}

export function setBoardPointerHoverListId(listId: string | null): void {
  if (hoverListId === listId) return
  hoverListId = listId
  notify()
}

export function setBoardPointerHoverTargets(next: {
  listId: string | null
  noteIndex: number | null
  listIndex: number | null
}): void {
  if (
    hoverListId === next.listId &&
    hoverNoteIndex === next.noteIndex &&
    hoverListIndex === next.listIndex
  ) {
    return
  }
  hoverListId = next.listId
  hoverNoteIndex = next.noteIndex
  hoverListIndex = next.listIndex
  notify()
}

export function endBoardPointerDrag(): BoardPointerDrag | null {
  const prev = active
  active = null
  hoverListId = null
  hoverNoteIndex = null
  hoverListIndex = null
  detachDragGuards()
  notify()
  return prev
}

export function listIdFromPoint(clientX: number, clientY: number): string | null {
  if (typeof document === 'undefined') return null
  const hit = document.elementFromPoint(clientX, clientY)
  if (!(hit instanceof Element)) return null
  const listEl = hit.closest(`[${LIST_ATTR}]`)
  return listEl?.getAttribute(LIST_ATTR) ?? null
}

/** Insert index for a note drop inside a list (0…length). Skips the dragged note’s own card. */
export function noteDropTargetFromPoint(
  clientX: number,
  clientY: number,
  draggingNoteId?: string
): BoardNoteDropTarget | null {
  if (typeof document === 'undefined') return null
  const listId = listIdFromPoint(clientX, clientY)
  if (!listId) return null
  const listEl = document.querySelector(`[${LIST_ATTR}="${CSS.escape(listId)}"]`)
  if (!(listEl instanceof HTMLElement)) return { listId, index: 0 }

  const cards = Array.from(listEl.querySelectorAll(`[${NOTE_ATTR}]`)).filter(
    (el): el is HTMLElement =>
      el instanceof HTMLElement &&
      el.getAttribute(NOTE_ATTR) !== null &&
      el.getAttribute(NOTE_ATTR) !== draggingNoteId
  )

  for (let i = 0; i < cards.length; i += 1) {
    const card = cards[i]
    if (!card) continue
    const rect = card.getBoundingClientRect()
    const midY = rect.top + rect.height / 2
    if (clientY < midY) return { listId, index: i }
  }
  return { listId, index: cards.length }
}

/**
 * Insert index for a list among siblings (0…count-1 after removal of dragged list).
 * Uses horizontal midpoints of `[data-daylane-list-id]` columns.
 */
export function listDropTargetFromPoint(
  clientX: number,
  clientY: number,
  draggingListId: string,
  listOrder: string[]
): BoardListDropTarget | null {
  if (typeof document === 'undefined') return null
  const others = listOrder.filter((id) => id !== draggingListId)
  if (others.length === 0) return { index: 0 }

  // Prefer columns that exist in the DOM in visual order
  const columns = others
    .map((id) => {
      const el = document.querySelector(`[${LIST_ATTR}="${CSS.escape(id)}"]`)
      if (!(el instanceof HTMLElement)) return null
      return { id, rect: el.getBoundingClientRect() }
    })
    .filter((entry): entry is { id: string; rect: DOMRect } => entry != null)

  if (columns.length === 0) {
    // Fallback: drop before hovered list id
    const hoverId = listIdFromPoint(clientX, clientY)
    if (!hoverId || hoverId === draggingListId) return { index: others.length }
    const idx = others.indexOf(hoverId)
    return { index: idx < 0 ? others.length : idx }
  }

  for (let i = 0; i < columns.length; i += 1) {
    const column = columns[i]
    if (!column) continue
    const midX = column.rect.left + column.rect.width / 2
    if (clientX < midX) return { index: i }
  }
  return { index: columns.length }
}

export const DAYLANE_LIST_ATTR = LIST_ATTR
export const DAYLANE_NOTE_ATTR = NOTE_ATTR

export function isNoDragPointerTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false
  return Boolean(target.closest('input, textarea, button, a, [data-no-drag="true"]'))
}
