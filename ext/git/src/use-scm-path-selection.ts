import { useCallback, useEffect, useState } from 'react'

export type ScmSelectModifiers = {
  metaKey: boolean
  ctrlKey: boolean
  shiftKey: boolean
}

/**
 * Path multi-select for an SCM change group (VS Code–style).
 * Click = replace, ⌘/Ctrl+click = toggle, Shift+click = range from anchor.
 */
export function useScmPathSelection(paths: readonly string[]) {
  const [selected, setSelected] = useState<Set<string>>(() => new Set())
  const [anchor, setAnchor] = useState<string | null>(null)

  const pathsKey = paths.join('\0')
  useEffect(() => {
    const alive = new Set(pathsKey ? pathsKey.split('\0') : [])
    setSelected((prev) => {
      let changed = false
      const next = new Set<string>()
      for (const path of prev) {
        if (alive.has(path)) next.add(path)
        else changed = true
      }
      return changed || next.size !== prev.size ? next : prev
    })
    setAnchor((prev) => (prev && alive.has(prev) ? prev : null))
  }, [pathsKey])

  const select = useCallback(
    (path: string, mods: ScmSelectModifiers) => {
      const index = paths.indexOf(path)
      if (index < 0) return

      if (mods.shiftKey && anchor != null) {
        const anchorIndex = paths.indexOf(anchor)
        if (anchorIndex >= 0) {
          const lo = Math.min(anchorIndex, index)
          const hi = Math.max(anchorIndex, index)
          setSelected(new Set(paths.slice(lo, hi + 1)))
          return
        }
      }

      if (mods.metaKey || mods.ctrlKey) {
        setSelected((prev) => {
          const next = new Set(prev)
          if (next.has(path)) next.delete(path)
          else next.add(path)
          return next
        })
        setAnchor(path)
        return
      }

      setSelected(new Set([path]))
      setAnchor(path)
    },
    [anchor, paths]
  )

  const selectAll = useCallback(() => {
    setSelected(new Set(paths))
    setAnchor(paths[0] ?? null)
  }, [paths])

  const clear = useCallback(() => {
    setSelected(new Set())
    setAnchor(null)
  }, [])

  /** Paths an action on `rowPath` should affect (bulk when row is in a multi-selection). */
  const actionPaths = useCallback(
    (rowPath: string): string[] => {
      if (selected.has(rowPath) && selected.size > 1) return [...selected]
      return [rowPath]
    },
    [selected]
  )

  const firstSelected =
    selected.size > 0 ? (paths.find((path) => selected.has(path)) ?? null) : null

  return {
    selected,
    anchor,
    firstSelected,
    select,
    selectAll,
    clear,
    actionPaths,
  }
}
