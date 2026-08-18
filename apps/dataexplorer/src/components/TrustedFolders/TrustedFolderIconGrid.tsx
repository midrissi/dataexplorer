import { cn } from '@4d/ui'
import { File, Folder } from 'lucide-react'
import { type KeyboardEvent, useRef } from 'react'
import { TrustedFolderImagePreview } from '~/components/TrustedFolders/TrustedFolderImagePreview'
import {
  extensionLabel,
  fileExtensionTone,
  isImageFileName,
  type TrustedFolderDirEntry,
} from '~/lib/trusted-folders'

export function TrustedFolderIconGrid({
  entries,
  selectedPath,
  onSelect,
  onOpenDirectory,
  onGoUp,
  onPickFile,
  onEscape,
}: {
  entries: TrustedFolderDirEntry[]
  selectedPath: string | null
  onSelect: (entry: TrustedFolderDirEntry) => void
  onOpenDirectory: (entry: TrustedFolderDirEntry) => void
  onGoUp?: () => void
  onPickFile?: (entry: TrustedFolderDirEntry) => void
  onEscape?: () => void
}) {
  const gridRef = useRef<HTMLDivElement>(null)

  const focusAndSelect = (entry: TrustedFolderDirEntry) => {
    onSelect(entry)
    const button = gridRef.current?.querySelectorAll<HTMLElement>('[data-tf-path]')
    const match = button && [...button].find((el) => el.dataset.tfPath === entry.path)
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
    const columns = gridColumnCount(gridRef.current)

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
      className="grid grid-cols-[repeat(auto-fill,minmax(5.75rem,1fr))] gap-1.5 p-2 focus-visible:outline-none"
      onKeyDown={onKeyDown}
    >
      {entries.map((entry, index) => {
        const selected = selectedPath === entry.path
        const isDir = entry.kind === 'directory'
        const isTabStop = index === tabStopIndex
        return (
          <button
            key={entry.path}
            type="button"
            role="option"
            aria-selected={selected}
            tabIndex={isTabStop ? 0 : -1}
            title={entry.name}
            data-tf-path={entry.path}
            className={cn(
              'flex flex-col gap-1 rounded-md border border-transparent p-1.5 text-left hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              selected && 'border-border/80 bg-muted'
            )}
            onClick={() => onSelect(entry)}
            onDoubleClick={() => {
              if (isDir) onOpenDirectory(entry)
              else onSelect(entry)
            }}
          >
            <div className="overflow-hidden rounded-sm">
              {isDir ? (
                <div className="flex h-16 items-center justify-center rounded-sm bg-amber-500/10">
                  <Folder className="h-7 w-7 text-amber-600 dark:text-amber-400" aria-hidden />
                </div>
              ) : isImageFileName(entry.name) ? (
                <TrustedFolderImagePreview path={entry.path} compact />
              ) : (
                <div className="flex h-16 items-center justify-center rounded-sm bg-muted/40">
                  <File className="h-6 w-6 text-muted-foreground" aria-hidden />
                </div>
              )}
            </div>
            <span className="line-clamp-2 min-h-7 font-medium text-[11px] leading-snug">
              {entry.name}
            </span>
            {!isDir ? (
              <span
                className={cn(
                  'w-fit rounded px-1 py-px font-mono text-[9px]',
                  fileExtensionTone(entry.name)
                )}
              >
                {extensionLabel(entry.name)}
              </span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}

function gridColumnCount(container: HTMLElement | null): number {
  if (!container) return 1
  const columns = getComputedStyle(container).gridTemplateColumns
  const count = columns.split(' ').filter(Boolean).length
  return Math.max(1, count)
}
