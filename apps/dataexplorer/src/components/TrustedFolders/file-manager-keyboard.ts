import type { KeyboardEvent } from 'react'
import type { TrustedFolderDirEntry } from '~/lib/trusted-folders'

export function tfItems(root: HTMLElement | null): HTMLElement[] {
  if (!root) return []
  return [...root.querySelectorAll<HTMLElement>('[data-tf-path]')]
}

export function tfEntryFromEl(el: HTMLElement): TrustedFolderDirEntry {
  return {
    path: el.dataset.tfPath ?? '',
    name: el.dataset.tfName ?? '',
    kind: el.dataset.tfKind === 'directory' ? 'directory' : 'file',
  }
}

export function focusTfItem(el: HTMLElement): void {
  el.focus()
  el.scrollIntoView({ block: 'nearest' })
}

export function handleTrustedTreeKeyDown(
  event: KeyboardEvent,
  opts: {
    root: HTMLElement | null
    selectedPath: string | null
    expandedPaths: ReadonlySet<string>
    onSelect: (entry: TrustedFolderDirEntry) => void
    onToggleExpand: (path: string) => void
    onOpenDirectory?: (entry: TrustedFolderDirEntry) => void
    onGoUp?: () => void
    onActivateFile?: (entry: TrustedFolderDirEntry) => void
  }
): void {
  const { key } = event
  if (
    key !== 'ArrowDown' &&
    key !== 'ArrowUp' &&
    key !== 'ArrowLeft' &&
    key !== 'ArrowRight' &&
    key !== 'Home' &&
    key !== 'End' &&
    key !== 'Enter' &&
    key !== 'Backspace'
  ) {
    return
  }

  const items = tfItems(opts.root)
  if (items.length === 0) return

  const index = items.findIndex((el) => el.dataset.tfPath === opts.selectedPath)
  const current = index >= 0 ? items[index] : items[0]
  if (!current) return

  const selectEl = (el: HTMLElement) => {
    opts.onSelect(tfEntryFromEl(el))
    focusTfItem(el)
  }

  if (key === 'ArrowDown') {
    event.preventDefault()
    const from = index < 0 ? -1 : index
    const next = items[Math.min(items.length - 1, from + 1)]
    if (next) selectEl(next)
    return
  }
  if (key === 'ArrowUp') {
    event.preventDefault()
    const from = index < 0 ? 0 : index
    const prev = items[Math.max(0, from - 1)]
    if (prev) selectEl(prev)
    return
  }
  if (key === 'Home') {
    event.preventDefault()
    selectEl(items[0])
    return
  }
  if (key === 'End') {
    event.preventDefault()
    const last = items[items.length - 1]
    if (last) selectEl(last)
    return
  }
  if (key === 'ArrowRight') {
    event.preventDefault()
    if (current.dataset.tfKind !== 'directory') return
    const path = current.dataset.tfPath ?? ''
    if (!opts.expandedPaths.has(path)) {
      opts.onToggleExpand(path)
      return
    }
    const child = items.find((el) => el.dataset.tfParent === path)
    if (child) selectEl(child)
    return
  }
  if (key === 'ArrowLeft') {
    event.preventDefault()
    const path = current.dataset.tfPath ?? ''
    if (current.dataset.tfKind === 'directory' && opts.expandedPaths.has(path)) {
      opts.onToggleExpand(path)
      return
    }
    const parent = items.find((el) => el.dataset.tfPath === current.dataset.tfParent)
    if (parent) selectEl(parent)
    return
  }
  if (key === 'Enter') {
    event.preventDefault()
    const entry = tfEntryFromEl(current)
    if (entry.kind === 'directory') opts.onOpenDirectory?.(entry)
    else if (opts.onActivateFile) opts.onActivateFile(entry)
    return
  }
  if (key === 'Backspace') {
    event.preventDefault()
    opts.onGoUp?.()
  }
}
