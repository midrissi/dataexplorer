/**
 * Browser FS via the File and Directory Entries API / webkitdirectory picker.
 * @see https://developer.mozilla.org/en-US/docs/Web/API/File_and_Directory_Entries_API
 *
 * Reads come from the user-selected FileList snapshot. Writes are kept in memory
 * only (the Entries API is read-only for disk).
 */

import {
  buildTreeFromFileList,
  type EntriesDirNode,
  findFourDProjectRelative,
  listDirEntries,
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
    // Chromium / Edge / Safari: dismissed without selection
    input.addEventListener('cancel', () => abort())

    document.body.appendChild(input)
    input.click()
  })
}

export function createEntriesFsAdapter(): FsAdapter {
  const roots = new Map<string, EntriesDirNode>()
  const memoryOverrides = new Map<string, string>()
  let rootSeq = 0

  return {
    id: 'entries',

    async pickProjectFile() {
      if (!isEntriesDirectoryPickerSupported()) {
        throw new Error(
          'Opening a project in the browser needs a directory picker (webkitdirectory). Try Chrome, Edge, Firefox, or Safari on desktop.'
        )
      }

      const files = await pickDirectoryFiles()
      const { rootName, root } = buildTreeFromFileList(files)
      const relativeProject = findFourDProjectRelative(root)
      if (!relativeProject) {
        throw new Error(
          `No .4DProject file found in “${rootName}”. Pick the project root or its Project folder.`
        )
      }

      rootSeq += 1
      const virtualRoot = `/browser/${rootSeq}-${sanitizeSegment(rootName)}`
      roots.set(virtualRoot, root)
      return `${virtualRoot}/${relativeProject}`
    },

    async exists(path) {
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
      const resolved = resolveUnderRoots(path, roots.keys())
      if (!resolved) return []
      const root = roots.get(resolved.rootPath)
      if (!root) return []
      const dir = walkDir(root, resolved.relative)
      if (!dir) return []
      return listDirEntries(dir)
    },

    async readTextFile(path) {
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
      return node.file.text()
    },

    async writeTextFile(path, content) {
      // Entries API is read-only on disk; keep edits in memory for the session.
      memoryOverrides.set(normalizePath(path), content)
    },
  }
}

export type { DirEntry }
