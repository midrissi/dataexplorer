/**
 * True when `code` can be parsed as a single expression (safe to `return (code)`).
 * Kept DOM-free so flow workers can import it without the terminal/console graph.
 */
export function isExpressionCode(code: string): boolean {
  const trimmed = code.trim()
  if (!trimmed) return false
  try {
    const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor as new (
      ...args: string[]
    ) => unknown
    new AsyncFunction(`"use strict"; return (${trimmed})`)
    return true
  } catch {
    return false
  }
}
