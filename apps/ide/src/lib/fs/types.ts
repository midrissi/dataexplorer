export type DirEntry = { name: string; kind: 'file' | 'directory' }

export type MkdirOptions = { recursive?: boolean }
export type RemoveOptions = { recursive?: boolean }

/** Backing store for workspace file I/O (open project, explorer, editors). */
export interface FsAdapter {
  readonly id: 'tauri' | 'entries' | 'server'
  pickProjectFile(): Promise<string | null>
  readTextFile(path: string): Promise<string>
  writeTextFile(path: string, content: string): Promise<void>
  exists(path: string): Promise<boolean>
  listDir(path: string): Promise<DirEntry[]>
  mkdir(path: string, options?: MkdirOptions): Promise<void>
  remove(path: string, options?: RemoveOptions): Promise<void>
  rename(from: string, to: string): Promise<void>
  copy(from: string, to: string): Promise<void>
}

export type FsBackend = FsAdapter['id']
