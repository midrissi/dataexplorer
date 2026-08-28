import { createEntriesFsAdapter } from './entries-fs-adapter'
import { createServerFsAdapter } from './server-fs-adapter'
import { createTauriFsAdapter } from './tauri-fs-adapter'
import type { FsAdapter, FsBackend } from './types'

export { createEntriesFsAdapter } from './entries-fs-adapter'
export { createServerFsAdapter } from './server-fs-adapter'
export { createTauriFsAdapter } from './tauri-fs-adapter'
export type { DirEntry, FsAdapter, FsBackend } from './types'

const isTauriShell = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window

/**
 * Resolve which FS backend to use.
 * - `tauri` when running inside the desktop shell
 * - `server` when `VITE_FS_BACKEND=server` (stub for now)
 * - `entries` File and Directory Entries / webkitdirectory in the browser
 */
export function resolveFsBackend(override?: FsBackend | string | null): FsBackend {
  const fromEnv =
    override ??
    (typeof import.meta !== 'undefined'
      ? (import.meta as ImportMeta & { env?: { VITE_FS_BACKEND?: string } }).env?.VITE_FS_BACKEND
      : undefined)

  if (fromEnv === 'server' || fromEnv === 'entries' || fromEnv === 'tauri') {
    return fromEnv
  }
  if (isTauriShell()) return 'tauri'
  return 'entries'
}

export function createFsAdapter(backend: FsBackend = resolveFsBackend()): FsAdapter {
  switch (backend) {
    case 'tauri':
      return createTauriFsAdapter()
    case 'server':
      return createServerFsAdapter()
    case 'entries':
      return createEntriesFsAdapter()
    default: {
      const _exhaustive: never = backend
      return _exhaustive
    }
  }
}
