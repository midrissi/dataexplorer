/** In-memory explorer move drag — HTML5 DataTransfer is unreliable in WebKit/Tauri. */

export const EXPLORER_PATHS_MIME = 'application/x-4d-explorer-paths'
export const EXPLORER_PATH_MIME = 'application/x-4d-explorer-path'

const DRAG_ROOT_CLASS = 'ide-explorer-dragging'

export type ExplorerDragItem = {
  path: string
  kind: 'file' | 'directory'
}

let activeItems: ExplorerDragItem[] | null = null
let dropTargetPath: string | null = null
const sessionListeners = new Set<() => void>()

function notifySessionListeners() {
  for (const listener of sessionListeners) listener()
}

function attachDragGuards() {
  if (typeof document === 'undefined') return
  document.documentElement.classList.add(DRAG_ROOT_CLASS)
}

function detachDragGuards() {
  if (typeof document === 'undefined') return
  document.documentElement.classList.remove(DRAG_ROOT_CLASS)
}

export function subscribeExplorerDragSession(listener: () => void): () => void {
  sessionListeners.add(listener)
  return () => {
    sessionListeners.delete(listener)
  }
}

export function beginExplorerDrag(items: readonly ExplorerDragItem[]): void {
  const seen = new Set<string>()
  const unique: ExplorerDragItem[] = []
  for (const item of items) {
    if (!item.path || seen.has(item.path)) continue
    seen.add(item.path)
    unique.push(item)
  }
  activeItems = unique.length > 0 ? unique : null
  dropTargetPath = null
  if (activeItems) attachDragGuards()
  else detachDragGuards()
  notifySessionListeners()
}

export function endExplorerDrag(): void {
  if (!activeItems && dropTargetPath == null) {
    detachDragGuards()
    return
  }
  activeItems = null
  dropTargetPath = null
  detachDragGuards()
  notifySessionListeners()
}

export function peekExplorerDragPaths(): string[] | null {
  return activeItems?.map((item) => item.path) ?? null
}

export function peekExplorerDragItems(): ExplorerDragItem[] | null {
  return activeItems
}

export function peekExplorerDropTarget(): string | null {
  return dropTargetPath
}

export function setExplorerDropTarget(path: string | null): void {
  if (dropTargetPath === path) return
  dropTargetPath = path
  notifySessionListeners()
}

export function isExplorerMoveDrag(dataTransfer?: DataTransfer | null): boolean {
  if (activeItems && activeItems.length > 0) return true
  if (!dataTransfer) return false
  const types = Array.from(dataTransfer.types)
  return types.includes(EXPLORER_PATHS_MIME) || types.includes(EXPLORER_PATH_MIME)
}

/** Whether `targetPath` is a valid move destination for the active (or given) drag paths. */
export function isValidExplorerDropTarget(
  targetPath: string,
  dragPaths: readonly string[]
): boolean {
  if (!targetPath || dragPaths.length === 0) return false
  return !dragPaths.some((from) => from === targetPath || targetPath.startsWith(`${from}/`))
}

/**
 * Resolve a folder drop target under the pointer.
 * Rows expose `data-explorer-abs-path` + `data-explorer-kind="directory"`.
 */
export function resolveExplorerDropTargetAtPoint(
  clientX: number,
  clientY: number,
  dragPaths: readonly string[]
): string | null {
  if (typeof document === 'undefined' || dragPaths.length === 0) return null
  const hit = document.elementFromPoint(clientX, clientY)
  const row = hit?.closest<HTMLElement>('[data-explorer-abs-path][data-explorer-kind="directory"]')
  const path = row?.dataset.explorerAbsPath
  if (!path || row?.dataset.explorerMissing === 'true') return null
  if (!isValidExplorerDropTarget(path, dragPaths)) return null
  return path
}

export function parseExplorerDragPaths(dataTransfer: DataTransfer): string[] {
  return parseExplorerDragItems(dataTransfer).map((item) => item.path)
}

export function parseExplorerDragItems(dataTransfer: DataTransfer): ExplorerDragItem[] {
  if (activeItems && activeItems.length > 0) return [...activeItems]

  const multi = dataTransfer.getData(EXPLORER_PATHS_MIME)
  if (multi) {
    try {
      const parsed = JSON.parse(multi) as unknown
      if (Array.isArray(parsed)) {
        if (parsed.every((entry) => typeof entry === 'string')) {
          return parsed.map((path) => ({ path, kind: 'file' as const }))
        }
        if (
          parsed.every(
            (entry) =>
              entry &&
              typeof entry === 'object' &&
              typeof (entry as ExplorerDragItem).path === 'string' &&
              ((entry as ExplorerDragItem).kind === 'file' ||
                (entry as ExplorerDragItem).kind === 'directory')
          )
        ) {
          return parsed as ExplorerDragItem[]
        }
      }
    } catch {
      // fall through
    }
  }
  const single = dataTransfer.getData(EXPLORER_PATH_MIME) || dataTransfer.getData('text/plain')
  if (!single) return []
  const lines = single
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
  return (lines.length > 0 ? lines : [single]).map((path) => ({ path, kind: 'file' as const }))
}
