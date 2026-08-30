/** Pointer-based board DnD — HTML5 dragover/drop does not fire in Tauri WKWebView. */

export type BoardPointerDrag = { kind: 'note'; id: string } | { kind: 'list'; id: string }

const DRAG_ROOT_CLASS = 'daylane-pointer-dragging'
const LIST_ATTR = 'data-daylane-list-id'
const STYLE_ID = 'daylane-pointer-dnd-style'

let active: BoardPointerDrag | null = null
let hoverListId: string | null = null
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

export function endBoardPointerDrag(): BoardPointerDrag | null {
  const prev = active
  active = null
  hoverListId = null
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

export const DAYLANE_LIST_ATTR = LIST_ATTR

export function isNoDragPointerTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false
  return Boolean(target.closest('input, textarea, button, a, [data-no-drag="true"]'))
}
