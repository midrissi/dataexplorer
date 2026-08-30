export type BlameHoverSide = 'above' | 'below'

export type BlameHoverBox = {
  /** Anchor Y in editor viewport (before side transform). */
  top: number
  left: number
  side: BlameHoverSide
}

export const BLAME_HOVER_GAP = 8
export const BLAME_HOVER_CARD_WIDTH = 320
/** Fallback until the card is measured. */
export const BLAME_HOVER_CARD_HEIGHT_EST = 220

/** Prefer above the annotation; flip below (and clamp X) when it would clip. */
export function resolveBlameHoverPlacement(input: {
  anchorTop: number
  anchorLeft: number
  anchorHeight: number
  viewportWidth: number
  viewportHeight: number
  cardWidth?: number
  cardHeight?: number
  gap?: number
}): BlameHoverBox {
  const gap = input.gap ?? BLAME_HOVER_GAP
  const cardWidth = input.cardWidth ?? BLAME_HOVER_CARD_WIDTH
  const cardHeight = input.cardHeight ?? BLAME_HOVER_CARD_HEIGHT_EST
  const spaceAbove = input.anchorTop
  const spaceBelow = input.viewportHeight - (input.anchorTop + input.anchorHeight)

  let side: BlameHoverSide
  if (spaceAbove >= cardHeight + gap) side = 'above'
  else if (spaceBelow >= cardHeight + gap) side = 'below'
  else side = spaceAbove >= spaceBelow ? 'above' : 'below'

  const top = side === 'above' ? input.anchorTop : input.anchorTop + input.anchorHeight

  const maxLeft = Math.max(8, input.viewportWidth - cardWidth - 8)
  const left = Math.min(Math.max(8, input.anchorLeft - 8), maxLeft)

  return { top, left, side }
}
