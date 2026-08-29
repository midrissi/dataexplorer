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
    mkdir: (path, options) =>
      invoke<void>('mkdir_path', { path, recursive: options?.recursive ?? true }),
    remove: (path, options) =>
      invoke<void>('remove_path', { path, recursive: options?.recursive ?? true }),
    rename: (from, to) => invoke<void>('rename_path', { from, to }),
    copy: (from, to) => invoke<void>('copy_path', { from, to }),
  }
}
