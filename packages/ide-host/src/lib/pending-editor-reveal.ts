const pendingReveals = new Map<string, { line: number; column: number }>()

export function setPendingEditorReveal(path: string, line: number, column: number): void {
  pendingReveals.set(path, { line, column })
}

export function clearPendingEditorReveal(path: string): void {
  pendingReveals.delete(path)
}

/** Read pending reveal without clearing (Strict Mode remounts need a second apply). */
export function peekPendingEditorReveal(
  path: string
): { line: number; column: number } | undefined {
  return pendingReveals.get(path)
}

export function consumePendingEditorReveal(
  path: string
): { line: number; column: number } | undefined {
  const reveal = pendingReveals.get(path)
  if (!reveal) return undefined
  // Delay clear so React Strict Mode's remount can still apply the same reveal.
  queueMicrotask(() => {
    const current = pendingReveals.get(path)
    if (current && current.line === reveal.line && current.column === reveal.column) {
      pendingReveals.delete(path)
    }
  })
  return reveal
}

export function dispatchEditorReveal(path: string, line: number, column: number): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(
    new CustomEvent('ide-reveal-position', {
      detail: { path, line, column },
    })
  )
}

export function revealEditorPosition(
  editor: {
    setPosition: (position: { lineNumber: number; column: number }) => void
    revealLineInCenter: (lineNumber: number) => void
    focus?: () => void
  },
  line: number,
  column: number
): void {
  editor.setPosition({ lineNumber: line, column })
  editor.revealLineInCenter(line)
  editor.focus?.()
}
