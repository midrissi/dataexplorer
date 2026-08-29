import type { CodeEditorInstance } from '@4d/ui/code-editor'
import { useEffect } from 'react'

function maxScrollTop(editor: CodeEditorInstance): number {
  return Math.max(0, editor.getScrollHeight() - editor.getLayoutInfo().height)
}

function maxScrollLeft(editor: CodeEditorInstance): number {
  return Math.max(0, editor.getScrollWidth() - editor.getLayoutInfo().width)
}

/** Keep Incoming, Current, and Result editors at the same scroll ratio. */
export function useMergeScrollSync(
  incoming: CodeEditorInstance | null,
  current: CodeEditorInstance | null,
  result: CodeEditorInstance | null
): void {
  useEffect(() => {
    const editors = [incoming, current, result].filter((editor): editor is CodeEditorInstance =>
      Boolean(editor)
    )
    if (editors.length < 2) return

    let syncing = false
    const disposables = editors.map((editor) =>
      editor.onDidScrollChange((event) => {
        if (syncing || !(event.scrollTopChanged || event.scrollLeftChanged)) return
        syncing = true
        const sourceMaxTop = maxScrollTop(editor)
        const sourceMaxLeft = maxScrollLeft(editor)
        const topRatio = sourceMaxTop === 0 ? 0 : editor.getScrollTop() / sourceMaxTop
        const leftRatio = sourceMaxLeft === 0 ? 0 : editor.getScrollLeft() / sourceMaxLeft
        for (const other of editors) {
          if (other === editor) continue
          other.setScrollTop(topRatio * maxScrollTop(other))
          other.setScrollLeft(leftRatio * maxScrollLeft(other))
        }
        requestAnimationFrame(() => {
          syncing = false
        })
      })
    )

    return () => {
      for (const disposable of disposables) disposable.dispose()
    }
  }, [current, incoming, result])
}
