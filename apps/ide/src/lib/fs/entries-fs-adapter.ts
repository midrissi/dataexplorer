/**
 * Browser FS via the File and Directory Entries API / webkitdirectory picker.
 * @see https://developer.mozilla.org/en-US/docs/Web/API/File_and_Directory_Entries_API
 *
 * Directory snapshots are persisted in IndexedDB so refresh can reopen the last project.
 * Disk writes are not available; edits stay in memory (+ IDB overrides).
 */

import {
  buildTreeFromSerializedFiles,
  flattenTreeToFiles,
  loadSerializedRoots,
  materializeFileContents,
  type SerializedBrowserRoot,
  saveSerializedRoot,
} from './entries-idb'
import {
  buildTreeFromFileList,
  type EntriesDirNode,
  findFourDProjectRelative,
  listDirEntries,
  readFileNodeText,
  walkDir,
  walkNode,
} from './entries-tree'
import { normalizePath, resolveUnderRoots, sanitizeSegment } from './path-utils'
import type { DirEntry, FsAdapter } from './types'

function isEntriesDirectoryPickerSupported(): boolean {
  if (typeof document === 'undefined') return false
  const input = document.createElement('input')
  return 'webkitdirectory' in input || 'directory' in input
}

function pickDirectoryFiles(): Promise<FileList> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.multiple = true
    input.setAttribute('webkitdirectory', '')
    input.setAttribute('directory', '')
    input.style.position = 'fixed'
    input.style.left = '-9999px'
    input.style.top = '0'
    input.tabIndex = -1

    let settled = false
    const finish = (fn: () => void) => {
      if (settled) return
      settled = true
      input.remove()
      fn()
    }

    const abort = () =>
      finish(() => reject(new DOMException('The user aborted a request.', 'AbortError')))

    input.addEventListener('change', () => {
      const files = input.files
      if (!files || files.length === 0) {
        abort()
        return
      }
      finish(() => resolve(files))
    })
    input.addEventListener('cancel', () => abort())

    document.body.appendChild(input)
    input.click()
  })
}

function overridesForRoot(
  virtualRoot: string,
  memoryOverrides: Map<string, string>
): Record<string, string> {
  const out: Record<string, string> = {}
  const prefix = `${virtualRoot}/`
  for (const [path, content] of memoryOverrides) {
    if (path === virtualRoot || path.startsWith(prefix)) {
      out[path] = content
    }
  }
  return out
}

export function createEntriesFsAdapter(): FsAdapter {
  const roots = new Map<string, EntriesDirNode>()
  const rootNames = new Map<string, string>()
  const memoryOverrides = new Map<string, string>()

  let hydratePromise: Promise<void> | null = null

  const ensureHydrated = () => {
    if (!hydratePromise) {
      hydratePromise = (async () => {
        const stored = await loadSerializedRoots()
        for (const row of stored) {
          roots.set(row.virtualRoot, buildTreeFromSerializedFiles(row.files))
          rootNames.set(row.virtualRoot, row.rootName)
          if (row.overrides) {
            for (const [path, content] of Object.entries(row.overrides)) {
              memoryOverrides.set(path, content)
            }
          }
        }
      })()
    }
    return hydratePromise
  }

  const persistRoot = async (virtualRoot: string) => {
    const root = roots.get(virtualRoot)
    if (!root) return
    const payload: SerializedBrowserRoot = {
      virtualRoot,
      rootName: rootNames.get(virtualRoot) ?? 'project',
      files: flattenTreeToFiles(root),
      overrides: overridesForRoot(virtualRoot, memoryOverrides),
    }
    await saveSerializedRoot(payload)
  }

  return {
    id: 'entries',

    async pickProjectFile() {
      await ensureHydrated()
      if (!isEntriesDirectoryPickerSupported()) {
        throw new Error(
          'Opening a project in the browser needs a directory picker (webkitdirectory). Try Chrome, Edge, Firefox, or Safari on desktop.'
        )
      }

      const files = await pickDirectoryFiles()
      const { rootName, root } = buildTreeFromFileList(files)
      await materializeFileContents(root)

      const relativeProject = findFourDProjectRelative(root)
      if (!relativeProject) {
        throw new Error(
          `No .4DProject file found in “${rootName}”. Pick the project root or its Project folder.`
        )
      }

      // Stable virtual root so recent-project paths survive refresh.
      const virtualRoot = `/browser/${sanitizeSegment(rootName)}`
      roots.set(virtualRoot, root)
      rootNames.set(virtualRoot, rootName)
      await persistRoot(virtualRoot)
      return `${virtualRoot}/${relativeProject}`
    },

    async exists(path) {
      await ensureHydrated()
      const normalized = normalizePath(path)
      if (memoryOverrides.has(normalized)) return true
      const resolved = resolveUnderRoots(normalized, roots.keys())
      if (!resolved) return false
      if (!resolved.relative) return true
      const root = roots.get(resolved.rootPath)
      if (!root) return false
      return walkNode(root, resolved.relative) != null
    },

    async listDir(path) {
      await ensureHydrated()
      const resolved = resolveUnderRoots(path, roots.keys())
      if (!resolved) return []
      const root = roots.get(resolved.rootPath)
      if (!root) return []
      const dir = walkDir(root, resolved.relative)
      if (!dir) return []
      return listDirEntries(dir)
    },

    async readTextFile(path) {
      await ensureHydrated()
      const normalized = normalizePath(path)
      const override = memoryOverrides.get(normalized)
      if (override !== undefined) {
        return override
      }
      const resolved = resolveUnderRoots(normalized, roots.keys())
      if (!resolved?.relative) {
        throw new Error(`File not found: ${path}`)
      }
      const root = roots.get(resolved.rootPath)
      if (!root) throw new Error(`File not found: ${path}`)
      const node = walkNode(root, resolved.relative)
      if (node?.kind !== 'file') {
        throw new Error(`File not found: ${path}`)
      }
      return readFileNodeText(node)
    },

    async writeTextFile(path, content) {
      await ensureHydrated()
      const normalized = normalizePath(path)
      memoryOverrides.set(normalized, content)
      const resolved = resolveUnderRoots(normalized, roots.keys())
      if (resolved) {
        await persistRoot(resolved.rootPath)
      }
    },
  }
}

export type { DirEntry }
