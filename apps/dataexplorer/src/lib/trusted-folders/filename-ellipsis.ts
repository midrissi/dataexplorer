const ELLIPSIS = '…'

export function estimatedCharsPerLine(widthPx: number, fontSizePx: number, glyphEm = 0.6): number {
  if (widthPx <= 0 || fontSizePx <= 0) return 8
  return Math.max(4, Math.floor(widthPx / (fontSizePx * glyphEm)))
}

/** Keep the start and end of `text` when it exceeds `maxChars`. */
export function ellipsizeMiddle(text: string, maxChars: number, ellipsis = ELLIPSIS): string {
  if (maxChars <= 0) return ''
  if (text.length <= maxChars) return text
  if (maxChars <= ellipsis.length) return ellipsis.slice(0, maxChars)
  const inner = maxChars - ellipsis.length
  const lastDot = text.lastIndexOf('.')
  const extLen = lastDot > 0 ? text.length - lastDot : 0
  const preferredEnd = extLen > 0 ? extLen + 4 : Math.ceil(inner / 2)
  const endLen = Math.min(inner - 1, Math.max(1, preferredEnd, Math.ceil(inner / 2)))
  const startLen = inner - endLen
  if (startLen <= 0) return `${ellipsis}${text.slice(text.length - inner)}`
  return `${text.slice(0, startLen)}${ellipsis}${text.slice(text.length - endLen)}`
}

/**
 * Fit a filename on two centered lines, ellipsizing the second line in the
 * middle so the start of the name and the extension stay visible.
 */
export function wrapFilenameTwoLines(name: string, charsPerLine: number): string {
  const n = Math.max(4, charsPerLine)
  if (name.length <= n) return name
  const lastDot = name.lastIndexOf('.')
  let breakAt = n
  // Do not orphan the last letters of `.jpg` onto their own line.
  if (lastDot > 0 && breakAt > lastDot && breakAt < name.length) {
    breakAt = lastDot
  }
  const rest = name.slice(breakAt)
  if (rest.length <= n) return `${name.slice(0, breakAt)}\n${rest}`
  return `${name.slice(0, n)}\n${ellipsizeMiddle(name.slice(n), n)}`
}
