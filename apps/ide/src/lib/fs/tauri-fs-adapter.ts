import type { DirEntry, FsAdapter } from './types'

async function invoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const { invoke: tauriInvoke } = await import('@tauri-apps/api/core')
  return tauriInvoke<T>(cmd, args)
}

export function createTauriFsAdapter(): FsAdapter {
  return {
    id: 'tauri',
    pickProjectFile: () => invoke<string | null>('pick_project_file'),
    readTextFile: (path) => invoke<string>('read_text_file', { path }),
    writeTextFile: (path, content) => invoke<void>('write_text_file', { path, content }),
    exists: (path) => invoke<boolean>('path_exists', { path }),
    listDir: (path) => invoke<DirEntry[]>('list_dir', { path }),
  }
}
