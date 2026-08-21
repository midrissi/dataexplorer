/** Canvas note block size — persisted on the flow node when the user resizes. */

export const NOTE_NODE_MIN_WIDTH = 180
export const NOTE_NODE_MIN_HEIGHT = 88
export const NOTE_NODE_DEFAULT_WIDTH = 280
export const NOTE_NODE_DEFAULT_HEIGHT = 200
export const NOTE_NODE_MAX_AUTO_HEIGHT = 480
/** Wider / taller card for template setup notes so markdown + mermaid fit. */
export const NOTE_GUIDE_WIDTH = 420
export const NOTE_GUIDE_GAP = 48
export const NOTE_GUIDE_MAX_HEIGHT = 900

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
  const trimmed = text.trim()
  if (trimmed.length === 0) {
    return { width: NOTE_NODE_DEFAULT_WIDTH, height: NOTE_NODE_DEFAULT_HEIGHT }
  }
  const hasMermaid = /```mermaid/.test(trimmed)
  const isGuide = hasMermaid || trimmed.length > 600
  const width = savedW ?? (isGuide ? NOTE_GUIDE_WIDTH : NOTE_NODE_DEFAULT_WIDTH)
  const charsPerLine = Math.max(28, Math.floor(width / 6.2))
  const paraLines = Math.ceil(trimmed.length / charsPerLine)
  const mermaidExtra = hasMermaid ? 160 : 0
  const maxHeight = isGuide ? NOTE_GUIDE_MAX_HEIGHT : NOTE_NODE_MAX_AUTO_HEIGHT
  const height = Math.min(
    maxHeight,
    Math.max(NOTE_NODE_DEFAULT_HEIGHT, 56 + paraLines * 14 + mermaidExtra)
  )
  return { width, height }
}
