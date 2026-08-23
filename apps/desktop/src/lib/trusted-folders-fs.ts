import type { TrustedFolderFsAPI } from '~/lib/trusted-folders'
import { mapPool } from '~/lib/trusted-folders/dir-summary'
import { contentTypeFromFileName } from '~/lib/trusted-folders/file-meta'
import { type TrustedFolderDirEntry, TrustedFolderError } from '~/lib/trusted-folders/types'

function joinChild(parent: string, name: string): string {
  const sep = parent.includes('\\') && !parent.startsWith('/') ? '\\' : '/'
  const trimmed = parent.replace(/[\\/]+$/, '')
  return `${trimmed}${sep}${name}`
}

function dateMs(value: Date | null | undefined): number | undefined {
  if (!(value instanceof Date)) return undefined
  const ms = value.getTime()
  return Number.isFinite(ms) ? ms : undefined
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

async function withDirectoryMeta(
  entry: TrustedFolderDirEntry,
  readDir: (path: string) => Promise<Array<{ name?: string }>>,
  stat: (path: string) => Promise<{
    mtime: Date | null
    birthtime?: Date | null
    atime?: Date | null
  }>
): Promise<TrustedFolderDirEntry> {
  try {
    const [children, info] = await Promise.all([readDir(entry.path), stat(entry.path)])
    return {
      ...entry,
      childCount: children.filter((child) => Boolean(child.name)).length,
      modifiedMs: dateMs(info.mtime),
      createdMs: dateMs(info.birthtime),
      accessedMs: dateMs(info.atime),
    }
  } catch {
    return entry
  }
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
      try {
        const { invoke } = await import('@tauri-apps/api/core')
        const rows = await invoke<
          Array<{
            name: string
            path: string
            isDir: boolean
            size?: number | null
            mtime?: number | null
            ctime?: number | null
            atime?: number | null
            childCount?: number | null
          }>
        >('trusted_list_dir', { path })
        return rows.map((row) => ({
          name: row.name,
          path: row.path,
          kind: row.isDir ? ('directory' as const) : ('file' as const),
          size: row.size ?? undefined,
          modifiedMs: row.mtime ?? undefined,
          createdMs: row.ctime ?? undefined,
          accessedMs: row.atime ?? undefined,
          childCount: row.childCount ?? undefined,
        }))
      } catch {
        // Fall back to plugin-fs (N round-trips) if the native command is unavailable.
      }
      const { readDir, stat } = await import('@tauri-apps/plugin-fs')
      const entries = await readDir(path)
      const mapped: TrustedFolderDirEntry[] = entries
        .filter((entry) => Boolean(entry.name))
        .map((entry) => {
          const name = entry.name ?? ''
          const kind = entry.isDirectory ? 'directory' : 'file'
          return { name, path: joinChild(path, name), kind }
        })
      const directories = mapped.filter((entry) => entry.kind === 'directory')
      if (directories.length === 0) return mapped
      const enriched = await mapPool(directories, 8, (entry) =>
        withDirectoryMeta(entry, readDir, stat)
      )
      const byPath = new Map(enriched.map((entry) => [entry.path, entry]))
      return mapped.map((entry) => byPath.get(entry.path) ?? entry)
    } catch (err) {
      mapScopeError(err)
    }
  },

  async statPath(path) {
    try {
      const { stat } = await import('@tauri-apps/plugin-fs')
      const info = await stat(path)
      return {
        size: info.size,
        modifiedMs: dateMs(info.mtime) ?? null,
        createdMs: dateMs(info.birthtime) ?? null,
        accessedMs: dateMs(info.atime) ?? null,
        isDirectory: info.isDirectory,
      }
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

  async writeFile(path, bytes) {
    try {
      const { writeFile } = await import('@tauri-apps/plugin-fs')
      await writeFile(path, bytes)
    } catch (err) {
      mapScopeError(err)
    }
  },

  async removeFile(path) {
    try {
      const { remove } = await import('@tauri-apps/plugin-fs')
      await remove(path)
    } catch (err) {
      mapScopeError(err)
    }
  },
}
