const pendingReveals = new Map<string, { line: number; column: number }>()

export function setPendingEditorReveal(path: string, line: number, column: number): void {
  pendingReveals.set(path, { line, column })
}

export function consumePendingEditorReveal(
  path: string,
): { line: number; column: number } | undefined {
  const reveal = pendingReveals.get(path)
  pendingReveals.delete(path)
  return reveal
}

export function dispatchEditorReveal(path: string, line: number, column: number): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(
    new CustomEvent('ide-reveal-position', {
      detail: { path, line, column },
    }),
  )
}

export function revealEditorPosition(
  editor: {
    setPosition: (position: { lineNumber: number; column: number }) => void
    revealLineInCenter: (lineNumber: number) => void
  },
  line: number,
  column: number,
): void {
  editor.setPosition({ lineNumber: line, column })
  editor.revealLineInCenter(line)
}
