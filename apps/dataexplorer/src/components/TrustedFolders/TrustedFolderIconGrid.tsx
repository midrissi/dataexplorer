import { useVirtualizer } from '@tanstack/react-virtual'
import { type KeyboardEvent, useLayoutEffect, useRef, useState } from 'react'
import { TrustedFolderIconTile } from '~/components/TrustedFolders/TrustedFolderIconTile'
import type { TrustedFolderDirEntry } from '~/lib/trusted-folders'
import {
  TRUSTED_FOLDER_ICON_GAP_PX,
  TRUSTED_FOLDER_ICON_PAD_PX,
  TRUSTED_FOLDER_ICON_ROW_PX,
  trustedFolderIconColumnCount,
} from '~/lib/trusted-folders/icon-grid-layout'

function scrollViewport(from: HTMLElement | null): HTMLElement | null {
  return from?.closest('[data-radix-scroll-area-viewport]') ?? from
}

export function TrustedFolderIconGrid({
  entries,
  selectedPath,
  onSelect,
  onOpenDirectory,
  onGoUp,
  onPickFile,
  onEscape,
  onClearSelection,
}: {
  entries: TrustedFolderDirEntry[]
  selectedPath: string | null
  onSelect: (entry: TrustedFolderDirEntry) => void
  onOpenDirectory: (entry: TrustedFolderDirEntry) => void
  onGoUp?: () => void
  onPickFile?: (entry: TrustedFolderDirEntry) => void
  onEscape?: () => void
  onClearSelection?: () => void
}) {
  const gridRef = useRef<HTMLDivElement>(null)
  const [viewportWidth, setViewportWidth] = useState(0)
  const columns = trustedFolderIconColumnCount(viewportWidth)
  const rowCount = Math.ceil(entries.length / columns) || 0

  useLayoutEffect(() => {
    const viewport = scrollViewport(gridRef.current)
    if (!viewport) return
    const update = () => setViewportWidth(viewport.clientWidth)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(viewport)
    return () => observer.disconnect()
  }, [])

  const virtualizer = useVirtualizer({
    count: rowCount,
    getScrollElement: () => scrollViewport(gridRef.current),
    estimateSize: () => TRUSTED_FOLDER_ICON_ROW_PX,
    gap: TRUSTED_FOLDER_ICON_GAP_PX,
    overscan: 2,
    paddingStart: TRUSTED_FOLDER_ICON_PAD_PX,
    paddingEnd: TRUSTED_FOLDER_ICON_PAD_PX,
  })

  const focusAndSelect = (entry: TrustedFolderDirEntry) => {
    onSelect(entry)
    const index = entries.findIndex((item) => item.path === entry.path)
    if (index >= 0) {
      virtualizer.scrollToIndex(Math.floor(index / columns), { align: 'auto' })
    }
    requestAnimationFrame(() => {
      const match = gridRef.current?.querySelector<HTMLElement>(
        `[data-tf-path="${CSS.escape(entry.path)}"]`
      )
      match?.focus()
    })
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (entries.length === 0) return
    const key = event.key
    const index = Math.max(
      0,
      entries.findIndex((entry) => entry.path === selectedPath)
    )

    if (key === 'ArrowRight' || key === 'ArrowLeft' || key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault()
      const delta =
        key === 'ArrowRight'
          ? 1
          : key === 'ArrowLeft'
            ? -1
            : key === 'ArrowDown'
              ? columns
              : -columns
      const next = Math.min(entries.length - 1, Math.max(0, index + delta))
      focusAndSelect(entries[next] ?? entries[0])
      return
    }
    if (key === 'Home') {
      event.preventDefault()
      focusAndSelect(entries[0])
      return
    }
    if (key === 'End') {
      event.preventDefault()
      focusAndSelect(entries[entries.length - 1] ?? entries[0])
      return
    }
    if (key === 'Enter') {
      event.preventDefault()
      const entry = entries[index]
      if (!entry) return
      if (entry.kind === 'directory') onOpenDirectory(entry)
      else if (onPickFile) onPickFile(entry)
      else onSelect(entry)
      return
    }
    if (key === 'Backspace') {
      event.preventDefault()
      onGoUp?.()
      return
    }
    if (key === 'Escape') {
      event.preventDefault()
      if (selectedPath) {
        onClearSelection?.()
        return
      }
      onEscape?.()
    }
  }

  const selectedIndex = entries.findIndex((entry) => entry.path === selectedPath)
  const tabStopIndex = selectedIndex >= 0 ? selectedIndex : 0

  return (
    <div
      ref={gridRef}
      role="listbox"
      aria-orientation="horizontal"
      className="relative w-full"
      style={{ height: Math.max(virtualizer.getTotalSize(), TRUSTED_FOLDER_ICON_ROW_PX) }}
      onKeyDown={onKeyDown}
      onClick={(event) => {
        if (event.target instanceof Element && event.target.closest('[data-tf-path]')) return
        onClearSelection?.()
      }}
    >
      {virtualizer.getVirtualItems().map((virtualRow) => {
        const start = virtualRow.index * columns
        const rowEntries = entries.slice(start, start + columns)
        return (
          <div
            key={virtualRow.key}
            className="absolute top-0 left-0 grid w-full overflow-hidden"
            style={{
              height: virtualRow.size,
              transform: `translateY(${virtualRow.start}px)`,
              gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
              gap: TRUSTED_FOLDER_ICON_GAP_PX,
              paddingLeft: TRUSTED_FOLDER_ICON_PAD_PX,
              paddingRight: TRUSTED_FOLDER_ICON_PAD_PX,
            }}
          >
            {rowEntries.map((entry, offset) => {
              const index = start + offset
              return (
                <TrustedFolderIconTile
                  key={entry.path}
                  entry={entry}
                  selected={selectedPath === entry.path}
                  isTabStop={index === tabStopIndex}
                  onSelect={onSelect}
                  onOpenDirectory={onOpenDirectory}
                  onPickFile={onPickFile}
                />
              )
            })}
          </div>
        )
      })}
    </div>
  )
}
