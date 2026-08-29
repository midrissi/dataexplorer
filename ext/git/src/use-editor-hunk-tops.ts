import type { CodeEditorInstance } from '@4d/ui/code-editor'
import { useLayoutEffect, useState } from 'react'

/** Pixel offsets of hunks from the top of the editor viewport (`null` when off-screen). */
export function useEditorHunkTops(
  editor: CodeEditorInstance | null,
  lines: readonly number[]
): Array<number | null> {
  const [tops, setTops] = useState<Array<number | null>>(() => lines.map(() => null))

  useLayoutEffect(() => {
    if (!editor || lines.length === 0) {
      setTops(lines.map(() => null))
      return
    }

    const sync = () => {
      const height = editor.getLayoutInfo().height
      setTops(
        lines.map((line) => {
          if (line < 0) return null
          const raw = editor.getTopForLineNumber(line + 1) - editor.getScrollTop()
          if (height <= 0 || raw < -28 || raw > height - 8) return null
          return Math.max(4, raw - 22)
        })
      )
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
  }, [editor, lines])

  return tops
}
