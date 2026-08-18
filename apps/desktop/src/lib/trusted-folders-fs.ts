import type { TrustedFolderFsAPI } from '~/lib/trusted-folders'
import { contentTypeFromFileName } from '~/lib/trusted-folders/file-meta'
import { TrustedFolderError } from '~/lib/trusted-folders/types'

function joinChild(parent: string, name: string): string {
  const sep = parent.includes('\\') && !parent.startsWith('/') ? '\\' : '/'
  const trimmed = parent.replace(/[\\/]+$/, '')
  return `${trimmed}${sep}${name}`
}

function mapScopeError(err: unknown): never {
  const message = err instanceof Error ? err.message : String(err)
  if (/scope|forbidden|not allowed|denied|path not allowed/i.test(message)) {
    throw new TrustedFolderError(
      'outside-scope',
      'Folder is outside the allowed filesystem (Home, Desktop, Documents, Downloads)'
    )
  }
  throw err
}

/** Tauri dialog + fs implementation registered by desktop and mobile shells. */
export const tauriTrustedFolderFs: TrustedFolderFsAPI = {
  async pickDirectory() {
    const { open } = await import('@tauri-apps/plugin-dialog')
    const selected = await open({ directory: true, multiple: false })
    if (typeof selected === 'string' && selected.trim()) return selected
    return null
  },

  async listDir(path) {
    try {
      const { readDir } = await import('@tauri-apps/plugin-fs')
      const entries = await readDir(path)
      return entries
        .filter((entry) => Boolean(entry.name))
        .map((entry) => {
          const name = entry.name ?? ''
          const kind = entry.isDirectory ? 'directory' : 'file'
          return { name, path: joinChild(path, name), kind }
        })
    } catch (err) {
      mapScopeError(err)
    }
  },

  async readFile(path) {
    try {
      const { readFile } = await import('@tauri-apps/plugin-fs')
      const bytes = await readFile(path)
      const name = path.split(/[\\/]/).pop() || 'file'
      return { name, bytes, mime: contentTypeFromFileName(name) }
    } catch (err) {
      mapScopeError(err)
    }
  },
}
