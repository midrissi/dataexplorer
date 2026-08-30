import type { FileDecoration } from '@4d/ide-extension-api'
import { useEffect, useState } from 'react'
import {
  FILE_DECORATION_COLOR_CLASS,
  fileDecorationRegistry,
} from '../services/file-decoration-registry'

function decorationEqual(a: FileDecoration | undefined, b: FileDecoration | undefined): boolean {
  if (a === b) return true
  if (!a || !b) return false
  return (
    a.badge === b.badge &&
    a.tooltip === b.tooltip &&
    a.color === b.color &&
    a.propagated === b.propagated
  )
}

/**
 * Resolve file decorations for a path. Re-renders only when *this* path’s
 * decoration changes (providers may notify frequently for large trees).
 */
export function useFileDecoration(
  relativePath: string,
  kind: 'file' | 'directory'
): FileDecoration | undefined {
  const [decoration, setDecoration] = useState(() =>
    fileDecorationRegistry.resolve(relativePath, kind)
  )

  useEffect(() => {
    setDecoration((prev) => {
      const next = fileDecorationRegistry.resolve(relativePath, kind)
      return decorationEqual(prev, next) ? prev : next
    })
    return fileDecorationRegistry.subscribe(() => {
      const next = fileDecorationRegistry.resolve(relativePath, kind)
      setDecoration((prev) => (decorationEqual(prev, next) ? prev : next))
    })
  }, [relativePath, kind])

  return decoration
}

export function fileDecorationColorClass(
  decoration: FileDecoration | undefined
): string | undefined {
  if (!decoration?.color) return undefined
  return FILE_DECORATION_COLOR_CLASS[decoration.color]
}
