import { COPY_SESSION_PATH_STORAGE_VERSION, DEFAULT_COPY_SESSION_PATH } from './types'

function storageKey(origin: string): string {
  return `copySessionPath:${COPY_SESSION_PATH_STORAGE_VERSION}:${origin}`
}

export function loadCopySessionPath(origin: string): string {
  if (typeof localStorage === 'undefined') return DEFAULT_COPY_SESSION_PATH
  try {
    const stored = localStorage.getItem(storageKey(origin))
    const trimmed = stored?.trim()
    return trimmed || DEFAULT_COPY_SESSION_PATH
  } catch {
    return DEFAULT_COPY_SESSION_PATH
  }
}

export function saveCopySessionPath(origin: string, path: string): void {
  if (typeof localStorage === 'undefined') return
  const trimmed = path.trim() || DEFAULT_COPY_SESSION_PATH
  try {
    localStorage.setItem(storageKey(origin), trimmed)
  } catch {
    // quota / private mode
  }
}
