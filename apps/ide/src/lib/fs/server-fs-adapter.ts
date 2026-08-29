import type { FsAdapter } from './types'

function notImplemented(method: string): never {
  throw new Error(
    `Server FS adapter is not implemented yet (${method}). Use Tauri desktop or the browser Entries API.`
  )
}

/** Placeholder for a future remote / HTTP workspace backend. */
export function createServerFsAdapter(): FsAdapter {
  return {
    id: 'server',
    pickProjectFile: async () => notImplemented('pickProjectFile'),
    readTextFile: async () => notImplemented('readTextFile'),
    writeTextFile: async () => notImplemented('writeTextFile'),
    exists: async () => notImplemented('exists'),
    listDir: async () => notImplemented('listDir'),
    mkdir: async () => notImplemented('mkdir'),
    remove: async () => notImplemented('remove'),
    rename: async () => notImplemented('rename'),
    copy: async () => notImplemented('copy'),
  }
}
