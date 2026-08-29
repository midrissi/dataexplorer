import type { FileDecoration } from '@4d/ide-extension-api'
import { useEffect, useState } from 'react'
import {
  FILE_DECORATION_COLOR_CLASS,
  fileDecorationRegistry,
} from '../services/file-decoration-registry'

export function useFileDecoration(
  relativePath: string,
  kind: 'file' | 'directory'
): FileDecoration | undefined {
  const [revision, setRevision] = useState(() => fileDecorationRegistry.getRevision())

  useEffect(() => {
    return fileDecorationRegistry.subscribe(() => {
      setRevision(fileDecorationRegistry.getRevision())
    })
  }, [])

  // revision forces re-resolve when providers update
  void revision
  return fileDecorationRegistry.resolve(relativePath, kind)
}

export function fileDecorationColorClass(
  decoration: FileDecoration | undefined
): string | undefined {
  if (!decoration?.color) return undefined
  return FILE_DECORATION_COLOR_CLASS[decoration.color]
}
