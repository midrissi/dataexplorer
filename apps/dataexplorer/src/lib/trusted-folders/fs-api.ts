import type { TrustedFolderDirEntry, TrustedFolderFileBytes, TrustedFolderStat } from './types'

/**
 * Native filesystem bridge registered by the desktop/mobile shell.
 * The shared web app never imports `@tauri-apps/plugin-*` directly.
 */
export type TrustedFolderFsAPI = {
  pickDirectory: () => Promise<string | null>
  listDir: (path: string) => Promise<TrustedFolderDirEntry[]>
  readFile: (path: string) => Promise<TrustedFolderFileBytes>
  /** Optional; used to fill file sizes after a fast directory listing. */
  statPath?: (path: string) => Promise<TrustedFolderStat>
  /** Optional; write bytes to an absolute path inside a trusted folder. */
  writeFile?: (path: string, bytes: Uint8Array) => Promise<void>
  /** Optional; delete a file at an absolute path inside a trusted folder. */
  removeFile?: (path: string) => Promise<void>
}

let _api: TrustedFolderFsAPI | null = null

/** Register the native FS implementation (called by the Tauri app). */
export function registerTrustedFolderFsAPI(api: TrustedFolderFsAPI | null): void {
  _api = api
}

export function getTrustedFolderFsAPI(): TrustedFolderFsAPI | null {
  return _api
}

export function hasTrustedFolderFs(): boolean {
  return _api != null
}
