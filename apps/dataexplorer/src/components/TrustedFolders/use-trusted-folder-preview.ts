import { useEffect, useState } from 'react'
import {
  attachFileStats,
  getTrustedFolderFsAPI,
  listTrustedDir,
  type TrustedFolderDirEntry,
} from '~/lib/trusted-folders'

export function useTrustedFolderPreview(selected: TrustedFolderDirEntry) {
  const [stat, setStat] = useState<Pick<TrustedFolderDirEntry, 'size' | 'modifiedMs'> | null>(null)
  const [children, setChildren] = useState<TrustedFolderDirEntry[] | null>(null)
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(null)

  const selectedPath = selected.path
  const selectedKind = selected.kind
  const needsStat =
    selected.kind === 'file' && (selected.size == null || selected.modifiedMs == null)

  useEffect(() => {
    if (!needsStat) return
    const statPath = getTrustedFolderFsAPI()?.statPath
    if (!statPath) return
    let cancelled = false
    void statPath(selectedPath)
      .then((info) => {
        if (cancelled) return
        setStat({ size: info.size, modifiedMs: info.modifiedMs ?? undefined })
      })
      .catch(() => {
        if (!cancelled) setStat(null)
      })
    return () => {
      cancelled = true
    }
  }, [needsStat, selectedPath])

  useEffect(() => {
    if (selectedKind !== 'directory') return
    let cancelled = false
    void (async () => {
      try {
        const listed = await listTrustedDir(selectedPath)
        const statPath = getTrustedFolderFsAPI()?.statPath
        const enriched = statPath ? await attachFileStats(listed, statPath) : listed
        if (!cancelled) setChildren(enriched)
      } catch {
        if (!cancelled) setChildren(null)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [selectedKind, selectedPath])

  const entry = {
    ...selected,
    size: selected.size ?? stat?.size,
    modifiedMs: selected.modifiedMs ?? stat?.modifiedMs,
  }

  return { entry, children, dimensions, setDimensions }
}
