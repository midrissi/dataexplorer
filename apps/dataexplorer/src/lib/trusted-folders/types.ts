/** Device-local folder the user has allowlisted for `$files` templates. */
export type TrustedFolder = {
  id: string
  /** Identifier used in `{{$files.alias}}`. */
  alias: string
  /** Absolute OS path. */
  path: string
  /** List nested files when picking at random. Default true. */
  recursive: boolean
}

export type TrustedFolderDirKind = 'file' | 'directory'

export type TrustedFolderDirEntry = {
  name: string
  /** Absolute path. */
  path: string
  kind: TrustedFolderDirKind
  /** File size in bytes, when known. */
  size?: number
  /** Last modification time in epoch milliseconds, when known. */
  modifiedMs?: number
  /** Creation time in epoch milliseconds, when known. */
  createdMs?: number
  /** Last access time in epoch milliseconds, when known. */
  accessedMs?: number
  /** Immediate child count for directories, when known. */
  childCount?: number
}

export type TrustedFolderStat = {
  size: number
  modifiedMs: number | null
  createdMs?: number | null
  accessedMs?: number | null
  isDirectory: boolean
}

export type TrustedFolderFileBytes = {
  name: string
  bytes: Uint8Array
  mime?: string
}

export type TrustedFolderErrorCode =
  | 'unavailable'
  | 'cancelled'
  | 'missing-folder'
  | 'missing-file'
  | 'empty'
  | 'invalid-path'
  | 'invalid-alias'
  | 'invalid-template'
  | 'outside-scope'

export class TrustedFolderError extends Error {
  readonly code: TrustedFolderErrorCode

  constructor(code: TrustedFolderErrorCode, message: string) {
    super(message)
    this.name = 'TrustedFolderError'
    this.code = code
  }
}

export type FilesTemplateRef = {
  alias: string
  /** Relative POSIX path inside the folder, or null for a random pick. */
  relativePath: string | null
  extensions: string[]
  recursive: boolean | null
}
