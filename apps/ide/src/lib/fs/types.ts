export type DirEntry = { name: string; kind: 'file' | 'directory' }

/** Backing store for workspace file I/O (open project, explorer, editors). */
export interface FsAdapter {
  readonly id: 'tauri' | 'entries' | 'server'
  pickProjectFile(): Promise<string | null>
  readTextFile(path: string): Promise<string>
  writeTextFile(path: string, content: string): Promise<void>
  exists(path: string): Promise<boolean>
  listDir(path: string): Promise<DirEntry[]>
}

export type FsBackend = FsAdapter['id']
