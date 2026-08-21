/** Canvas note block size — persisted on the flow node when the user resizes. */

export const NOTE_NODE_MIN_WIDTH = 180
export const NOTE_NODE_MIN_HEIGHT = 88
export const NOTE_NODE_DEFAULT_WIDTH = 280
export const NOTE_NODE_DEFAULT_HEIGHT = 200
export const NOTE_NODE_MAX_AUTO_HEIGHT = 480

function positive(value: number | undefined): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined
}

export function noteTextFromNode(node: {
  data?: { config?: Record<string, unknown>; notes?: string }
}): string {
  const config = node.data?.config
  const fromConfig = typeof config?.text === 'string' ? config.text : ''
  return (fromConfig || node.data?.notes || '').trim()
}

/** Saved size if present, otherwise a text-aware default so guides start readable. */
export function estimateNoteNodeSize(
  text: string,
  saved?: { width?: number; height?: number }
): { width: number; height: number } {
  const savedW = positive(saved?.width)
  const savedH = positive(saved?.height)
  if (savedW && savedH) {
    return {
      width: Math.max(NOTE_NODE_MIN_WIDTH, savedW),
      height: Math.max(NOTE_NODE_MIN_HEIGHT, savedH),
    }
  }
  const chars = text.trim().length
  if (chars === 0) {
    return { width: NOTE_NODE_DEFAULT_WIDTH, height: NOTE_NODE_DEFAULT_HEIGHT }
  }
  const lines = Math.max(8, Math.ceil(chars / 48))
  const height = Math.min(
    NOTE_NODE_MAX_AUTO_HEIGHT,
    Math.max(NOTE_NODE_DEFAULT_HEIGHT, 44 + lines * 13)
  )
  return { width: NOTE_NODE_DEFAULT_WIDTH, height }
}
