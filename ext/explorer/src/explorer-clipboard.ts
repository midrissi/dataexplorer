export type ExplorerClipboardMode = 'copy' | 'cut'

export type ExplorerClipboard = {
  mode: ExplorerClipboardMode
  paths: string[]
}

let clipboard: ExplorerClipboard | null = null
const listeners = new Set<() => void>()

export function getExplorerClipboard(): ExplorerClipboard | null {
  return clipboard
}

export function setExplorerClipboard(next: ExplorerClipboard | null): void {
  clipboard = next
  for (const listener of listeners) listener()
}

export function subscribeExplorerClipboard(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function clearExplorerClipboard(): void {
  setExplorerClipboard(null)
}
