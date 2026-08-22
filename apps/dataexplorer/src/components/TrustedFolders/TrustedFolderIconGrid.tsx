import { type KeyboardEvent, useRef } from 'react'
import { TrustedFolderIconTile } from '~/components/TrustedFolders/TrustedFolderIconTile'
import { countItemsInFirstRow, type TrustedFolderDirEntry } from '~/lib/trusted-folders'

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

  const focusAndSelect = (entry: TrustedFolderDirEntry) => {
    onSelect(entry)
    const buttons = gridRef.current?.querySelectorAll<HTMLElement>('[data-tf-path]')
    const match = buttons && [...buttons].find((el) => el.dataset.tfPath === entry.path)
    match?.focus()
    match?.scrollIntoView({ block: 'nearest' })
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (entries.length === 0) return
    const key = event.key
    const index = Math.max(
      0,
      entries.findIndex((entry) => entry.path === selectedPath)
    )
    const columns = countItemsInFirstRow(gridRef.current)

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
      className="grid min-h-full w-full grid-cols-[repeat(auto-fill,minmax(7.25rem,1fr))] content-start gap-2 p-3"
      onKeyDown={onKeyDown}
      onClick={(event) => {
        if (event.target instanceof Element && event.target.closest('[data-tf-path]')) return
        onClearSelection?.()
      }}
    >
      {entries.map((entry, index) => (
        <TrustedFolderIconTile
          key={entry.path}
          entry={entry}
          selected={selectedPath === entry.path}
          isTabStop={index === tabStopIndex}
          onSelect={onSelect}
          onOpenDirectory={onOpenDirectory}
          onPickFile={onPickFile}
        />
      ))}
    </div>
  )
}
