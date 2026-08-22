/** Pointer position over an edge while dragging a palette block. */

export type PaletteInsertHover = {
  edgeId: string
  clientX: number
  clientY: number
}

let hover: PaletteInsertHover | null = null
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

export function subscribePaletteInsertHover(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function peekPaletteInsertHover(): PaletteInsertHover | null {
  return hover
}

export function setPaletteInsertHover(
  edgeId: string | undefined,
  clientX: number,
  clientY: number
): void {
  if (!edgeId) {
    if (hover === null) return
    hover = null
    emit()
    return
  }
  if (hover && hover.edgeId === edgeId && hover.clientX === clientX && hover.clientY === clientY) {
    return
  }
  hover = { edgeId, clientX, clientY }
  emit()
}

export function clearPaletteInsertHover(): void {
  if (hover === null) return
  hover = null
  emit()
}

let nodeMoveInsertActive = false

/** True while Shift-dragging a canvas node to drop it onto a wire. */
export function peekNodeMoveInsertActive(): boolean {
  return nodeMoveInsertActive
}

export function setNodeMoveInsertActive(active: boolean): void {
  if (nodeMoveInsertActive === active) return
  nodeMoveInsertActive = active
  if (!active) {
    hover = null
  }
  emit()
}
