import type { CodeEditorInstance } from '@4d/ui/code-editor'
import { useEffect } from 'react'

function editorMaxScrollTop(editor: CodeEditorInstance): number {
  return Math.max(0, editor.getScrollHeight() - editor.getLayoutInfo().height)
}

function elementMaxScrollTop(el: HTMLElement): number {
  return Math.max(0, el.scrollHeight - el.clientHeight)
}

/**
 * Keep Monaco and the markdown preview scrolled to the same relative position
 * while split mode is active.
 */
export function useMarkdownSplitScrollSync(
  enabled: boolean,
  editor: CodeEditorInstance | null,
  previewEl: HTMLElement | null
): void {
  useEffect(() => {
    if (!enabled || !editor || !previewEl) return

    let syncing = false
    const release = () => {
      requestAnimationFrame(() => {
        syncing = false
      })
    }

    const disposeEditor = editor.onDidScrollChange((event) => {
      if (syncing || !event.scrollTopChanged) return
      syncing = true
      const sourceMax = editorMaxScrollTop(editor)
      const ratio = sourceMax === 0 ? 0 : editor.getScrollTop() / sourceMax
      previewEl.scrollTop = ratio * elementMaxScrollTop(previewEl)
      release()
    })

    const handlePreviewScroll = () => {
      if (syncing) return
      syncing = true
      const sourceMax = elementMaxScrollTop(previewEl)
      const ratio = sourceMax === 0 ? 0 : previewEl.scrollTop / sourceMax
      editor.setScrollTop(ratio * editorMaxScrollTop(editor))
      release()
    }

    previewEl.addEventListener('scroll', handlePreviewScroll, { passive: true })

    return () => {
      disposeEditor.dispose()
      previewEl.removeEventListener('scroll', handlePreviewScroll)
    }
  }, [enabled, editor, previewEl])
}
