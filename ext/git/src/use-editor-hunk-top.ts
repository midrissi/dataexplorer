import type { CodeEditorInstance } from '@4d/ui/code-editor'
import { useLayoutEffect, useState } from 'react'

/** Pixel offset of a hunk from the top of the editor viewport, or null when off-screen. */
export function useEditorHunkTop(
  editor: CodeEditorInstance | null,
  line: number | null
): number | null {
  const [top, setTop] = useState<number | null>(null)

  useLayoutEffect(() => {
    if (!editor || line == null || line < 0) {
      setTop(null)
      return
    }

    const sync = () => {
      const raw = editor.getTopForLineNumber(line + 1) - editor.getScrollTop()
      const height = editor.getLayoutInfo().height
      if (height <= 0) {
        setTop(4)
        return
      }
      setTop(Math.min(Math.max(4, raw - 22), height - 28))
    }

    sync()
    const frame = requestAnimationFrame(sync)
    const scroll = editor.onDidScrollChange(sync)
    const layout = editor.onDidLayoutChange(sync)
    return () => {
      cancelAnimationFrame(frame)
      scroll.dispose()
      layout.dispose()
    }
  }, [editor, line])

  return top
}
