import './blocks'
import { defaultConfigForType, defaultPortsForType } from './blocks/registry'
import { hitFlowEdgeInsertTarget } from './hit-edge-insert'
import { NOTE_NODE_DEFAULT_HEIGHT, NOTE_NODE_DEFAULT_WIDTH } from './note-size'
import { clearPaletteInsertHover, setPaletteInsertHover } from './palette-insert-hover'
import type { FlowNode, FlowNodeType } from './types'

/** Custom MIME for HTML5 DnD (web). Desktop WKWebView does not deliver dragover/drop. */
export const FLOW_NODE_DND_MIME = 'application/x-quadrokit-flow-node'

/**
 * Legacy `text/plain` prefix. Avoid setting `text/plain` on dragstart — it can
 * escalate to an OS text drag. Kept for decode compatibility only.
 */
export const FLOW_NODE_DND_TEXT_PREFIX = 'quadrokit-flow-node:'

/** Dispatched on `.flow-canvas` when a palette block is dropped via pointer DnD. */
export const FLOW_PALETTE_DROP_EVENT = 'quadrokit:flow-palette-drop'

export type FlowPaletteDropDetail = {
  type: string
  clientX: number
  clientY: number
  /** When set, splice the block onto this edge instead of a free canvas drop. */
  edgeId?: string
}

const POINTER_DRAG_THRESHOLD_PX = 6

/** In-memory drag payload — used by pointer DnD and as HTML5 fallback. */
let activeFlowNodeDragType: string | null = null
let flowNodeDragDidDrop = false
const dragListeners = new Set<() => void>()

function emitFlowNodeDragChange() {
  for (const listener of dragListeners) listener()
}

/** Subscribe to palette drag start/end (edges show insert targets while dragging). */
export function subscribeFlowNodeDrag(listener: () => void): () => void {
  dragListeners.add(listener)
  return () => {
    dragListeners.delete(listener)
  }
}

export function beginFlowNodeDrag(type: string): void {
  activeFlowNodeDragType = type
  flowNodeDragDidDrop = false
  emitFlowNodeDragChange()
}

export function markFlowNodeDragDropped(): void {
  flowNodeDragDidDrop = true
  activeFlowNodeDragType = null
  emitFlowNodeDragChange()
}

/** Clears active drag; returns whether a canvas drop already handled it. */
export function endFlowNodeDrag(): { didDrop: boolean } {
  const didDrop = flowNodeDragDidDrop
  activeFlowNodeDragType = null
  flowNodeDragDidDrop = false
  emitFlowNodeDragChange()
  return { didDrop }
}

export function peekFlowNodeDragType(): string | null {
  return activeFlowNodeDragType
}

export function encodeFlowNodeDragType(type: string): string {
  return `${FLOW_NODE_DND_TEXT_PREFIX}${type}`
}

/** Read palette drag type from drop (module state, custom MIME, or legacy text). */
export function decodeFlowNodeDragType(dataTransfer: DataTransfer): string | null {
  const active = activeFlowNodeDragType?.trim()
  if (active) return active
  const custom = dataTransfer.getData(FLOW_NODE_DND_MIME).trim()
  if (custom) return custom
  const text = dataTransfer.getData('text/plain').trim()
  if (text.startsWith(FLOW_NODE_DND_TEXT_PREFIX)) {
    return text.slice(FLOW_NODE_DND_TEXT_PREFIX.length).trim() || null
  }
  return null
}

/**
 * Pointer-based palette → canvas drag. Required on Tauri/WKWebView where HTML5
 * `dragover`/`drop` never fire for in-page custom MIME drags.
 */
export function startFlowPalettePointerDrag(
  event: Pick<PointerEvent, 'button' | 'clientX' | 'clientY'>,
  type: string,
  options?: {
    /** Palette row to clone as the drag shadow. */
    sourceEl?: HTMLElement | null
    onDragStarted?: () => void
    onSettled?: (result: { didDrop: boolean; didDrag: boolean }) => void
  }
): void {
  if (event.button !== 0) return
  const startX = event.clientX
  const startY = event.clientY
  let dragging = false
  let ghost: HTMLElement | null = null
  let offsetX = 0
  let offsetY = 0
  const previousCursor = globalThis.document.body.style.cursor
  const previousUserSelect = globalThis.document.body.style.userSelect

  const moveGhost = (clientX: number, clientY: number) => {
    if (!ghost) return
    ghost.style.transform = `translate(${clientX - offsetX}px, ${clientY - offsetY}px)`
  }

  const removeGhost = () => {
    ghost?.remove()
    ghost = null
  }

  const cleanup = (didDrop: boolean) => {
    globalThis.window.removeEventListener('pointermove', onMove)
    globalThis.window.removeEventListener('pointerup', onUp)
    globalThis.window.removeEventListener('pointercancel', onCancel)
    globalThis.document.body.style.cursor = previousCursor
    globalThis.document.body.style.userSelect = previousUserSelect
    clearPaletteInsertHover()
    removeGhost()
    endFlowNodeDrag()
    options?.onSettled?.({ didDrop, didDrag: dragging })
  }

  const createGhost = (clientX: number, clientY: number) => {
    const source = options?.sourceEl
    if (!source) return
    const rect = source.getBoundingClientRect()
    offsetX = Math.min(Math.max(clientX - rect.left, 8), Math.max(rect.width - 8, 8))
    offsetY = Math.min(Math.max(clientY - rect.top, 8), Math.max(rect.height - 8, 8))
    const clone = source.cloneNode(true) as HTMLElement
    clone.removeAttribute('id')
    clone.setAttribute('aria-hidden', 'true')
    clone.style.position = 'fixed'
    clone.style.left = '0'
    clone.style.top = '0'
    clone.style.width = `${rect.width}px`
    clone.style.margin = '0'
    clone.style.zIndex = '9999'
    clone.style.pointerEvents = 'none'
    clone.style.opacity = '0.92'
    clone.style.boxShadow = '0 8px 24px rgba(0,0,0,0.18)'
    clone.style.borderRadius = '6px'
    clone.style.background = 'var(--background)'
    clone.style.cursor = 'copy'
    clone.style.willChange = 'transform'
    globalThis.document.body.appendChild(clone)
    ghost = clone
    moveGhost(clientX, clientY)
  }

  const onMove = (ev: PointerEvent) => {
    if (!dragging) {
      if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < POINTER_DRAG_THRESHOLD_PX) return
      dragging = true
      beginFlowNodeDrag(type)
      globalThis.document.body.style.cursor = 'copy'
      globalThis.document.body.style.userSelect = 'none'
      createGhost(ev.clientX, ev.clientY)
      options?.onDragStarted?.()
      setPaletteInsertHover(hitFlowEdgeInsertTarget(ev.clientX, ev.clientY), ev.clientX, ev.clientY)
      return
    }
    moveGhost(ev.clientX, ev.clientY)
    setPaletteInsertHover(hitFlowEdgeInsertTarget(ev.clientX, ev.clientY), ev.clientX, ev.clientY)
  }

  const onUp = (ev: PointerEvent) => {
    if (!dragging) {
      cleanup(false)
      return
    }
    const canvas = globalThis.document.querySelector('.flow-canvas')
    const under = globalThis.document.elementFromPoint(ev.clientX, ev.clientY)
    const edgeId = hitFlowEdgeInsertTarget(ev.clientX, ev.clientY)
    const inCanvas = Boolean(canvas && under && canvas.contains(under))
    if (inCanvas && canvas) {
      markFlowNodeDragDropped()
      canvas.dispatchEvent(
        new CustomEvent<FlowPaletteDropDetail>(FLOW_PALETTE_DROP_EVENT, {
          detail: { type, clientX: ev.clientX, clientY: ev.clientY, edgeId },
          bubbles: true,
        })
      )
      cleanup(true)
      return
    }
    cleanup(false)
  }

  const onCancel = () => {
    cleanup(false)
  }

  globalThis.window.addEventListener('pointermove', onMove)
  globalThis.window.addEventListener('pointerup', onUp)
  globalThis.window.addEventListener('pointercancel', onCancel)
}

export function createFlowNode(type: FlowNodeType, position: { x: number; y: number }): FlowNode {
  const ports = defaultPortsForType(type)
  return {
    id: `${type}_${Date.now()}`,
    type,
    position,
    ...(type === 'note'
      ? { width: NOTE_NODE_DEFAULT_WIDTH, height: NOTE_NODE_DEFAULT_HEIGHT }
      : {}),
    data: {
      name: type,
      inputs: ports.inputs,
      outputs: ports.outputs,
      config: defaultConfigForType(type),
    },
  }
}
