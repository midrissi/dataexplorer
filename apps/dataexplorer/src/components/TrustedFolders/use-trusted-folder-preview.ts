import { useEffect, useState } from 'react'
import {
  attachFileStats,
  getTrustedFolderFsAPI,
  listTrustedDir,
  type TrustedFolderDirEntry,
} from '~/lib/trusted-folders'

function needsFileStat(entry: TrustedFolderDirEntry): boolean {
  return entry.kind === 'file' && (entry.size == null || entry.modifiedMs == null)
}

export function useTrustedFolderPreview(selected: TrustedFolderDirEntry) {
  const selectedPath = selected.path
  const selectedKind = selected.kind
  const waitingForStat = needsFileStat(selected)

  const [previewPath, setPreviewPath] = useState(selectedPath)
  const [stat, setStat] = useState<Pick<TrustedFolderDirEntry, 'size' | 'modifiedMs'> | null>(null)
  const [statPending, setStatPending] = useState(waitingForStat)
  const [children, setChildren] = useState<TrustedFolderDirEntry[] | null>(null)
  const [listingPending, setListingPending] = useState(selectedKind === 'directory')
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(null)

  if (selectedPath !== previewPath) {
    setPreviewPath(selectedPath)
    setStat(null)
    setStatPending(needsFileStat(selected))
    setChildren(null)
    setListingPending(selected.kind === 'directory')
    setDimensions(null)
  }

  useEffect(() => {
    if (!waitingForStat) {
      setStatPending(false)
      return
    }
    const statPath = getTrustedFolderFsAPI()?.statPath
    if (!statPath) {
      setStatPending(false)
      return
    }
    let cancelled = false
    void statPath(selectedPath)
      .then((info) => {
        if (cancelled) return
        setStat({ size: info.size, modifiedMs: info.modifiedMs ?? undefined })
        setStatPending(false)
      })
      .catch(() => {
        if (!cancelled) setStatPending(false)
      })
    return () => {
      cancelled = true
    }
  }, [waitingForStat, selectedPath])

  useEffect(() => {
    if (selectedKind !== 'directory') {
      setListingPending(false)
      return
    }
    let cancelled = false
    void (async () => {
      try {
        const listed = await listTrustedDir(selectedPath)
        const statPath = getTrustedFolderFsAPI()?.statPath
        const enriched = statPath ? await attachFileStats(listed, statPath) : listed
        if (!cancelled) {
          setChildren(enriched)
          setListingPending(false)
        }
      } catch {
        if (!cancelled) setListingPending(false)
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

  return { entry, children, dimensions, setDimensions, listingPending, statPending }
}
