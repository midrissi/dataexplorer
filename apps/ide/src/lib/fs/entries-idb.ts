import { isBinaryPreviewPath } from '@4d/ide-project'
import {
  createDirNode,
  type EntriesDirNode,
  type EntriesFileNode,
  type EntriesNode,
} from './entries-tree'

export type SerializedBrowserFile = {
  /** Path relative to the virtual root (no leading slash). */
  path: string
  content: string
  /** When `base64`, `content` is binary. Omitted / `utf8` = text. */
  encoding?: 'utf8' | 'base64'
}

export type SerializedBrowserRoot = {
  virtualRoot: string
  rootName: string
  files: SerializedBrowserFile[]
  /** Absolute virtual paths → in-memory edits (Entries API cannot write disk). */
  overrides?: Record<string, string>
}

const DB_NAME = '4d-ide-browser-fs'
const DB_VERSION = 1
const STORE = 'roots'

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onerror = () => reject(request.error ?? new Error('IndexedDB open failed'))
    request.onsuccess = () => resolve(request.result)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'virtualRoot' })
      }
    }
  })
}

function idbReq<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'))
    request.onsuccess = () => resolve(request.result)
  })
}

export async function loadSerializedRoots(): Promise<SerializedBrowserRoot[]> {
  if (typeof indexedDB === 'undefined') return []
  try {
    const db = await openDb()
    try {
      const tx = db.transaction(STORE, 'readonly')
      const store = tx.objectStore(STORE)
      const rows = await idbReq(store.getAll())
      return (rows as SerializedBrowserRoot[]).filter(
        (row) => row && typeof row.virtualRoot === 'string' && Array.isArray(row.files)
      )
    } finally {
      db.close()
    }
  } catch {
    return []
  }
}

export async function saveSerializedRoot(root: SerializedBrowserRoot): Promise<void> {
  if (typeof indexedDB === 'undefined') return
  try {
    const db = await openDb()
    try {
      const tx = db.transaction(STORE, 'readwrite')
      await idbReq(tx.objectStore(STORE).put(root))
    } finally {
      db.close()
    }
  } catch {
    /* quota / private mode */
  }
}

export async function deleteSerializedRoot(virtualRoot: string): Promise<void> {
  if (typeof indexedDB === 'undefined') return
  try {
    const db = await openDb()
    try {
      const tx = db.transaction(STORE, 'readwrite')
      await idbReq(tx.objectStore(STORE).delete(virtualRoot))
    } finally {
      db.close()
    }
  } catch {
    /* ignore */
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64)
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i)
  return out
}

export function flattenTreeToFiles(dir: EntriesDirNode, prefix = ''): SerializedBrowserFile[] {
  const out: SerializedBrowserFile[] = []
  for (const [name, child] of dir.children) {
    const path = prefix ? `${prefix}/${name}` : name
    if (child.kind === 'file') {
      out.push(serializeFileNode(path, child))
    } else {
      out.push(...flattenTreeToFiles(child, path))
    }
  }
  return out
}

function serializeFileNode(path: string, node: EntriesFileNode): SerializedBrowserFile {
  if (node.bytes) {
    return { path, content: bytesToBase64(node.bytes), encoding: 'base64' }
  }
  return { path, content: node.content ?? '', encoding: 'utf8' }
}

export function buildTreeFromSerializedFiles(files: SerializedBrowserFile[]): EntriesDirNode {
  const root = createDirNode()
  for (const file of files) {
    const parts = file.path.replace(/\\/g, '/').split('/').filter(Boolean)
    if (parts.length === 0) continue
    if (file.encoding === 'base64') {
      insertBinaryFile(root, parts, base64ToBytes(file.content))
    } else {
      insertContentFile(root, parts, file.content)
    }
  }
  return root
}

function insertContentFile(dir: EntriesDirNode, parts: string[], content: string): void {
  if (parts.length === 0) return
  const [head, ...tail] = parts
  if (!head || head === '.' || head === '..') return
  if (tail.length === 0) {
    dir.children.set(head, { kind: 'file', content })
    return
  }
  let child = dir.children.get(head)
  if (child?.kind !== 'directory') {
    child = createDirNode()
    dir.children.set(head, child)
  }
  insertContentFile(child, tail, content)
}

function insertBinaryFile(dir: EntriesDirNode, parts: string[], bytes: Uint8Array): void {
  if (parts.length === 0) return
  const [head, ...tail] = parts
  if (!head || head === '.' || head === '..') return
  if (tail.length === 0) {
    dir.children.set(head, { kind: 'file', bytes })
    return
  }
  let child = dir.children.get(head)
  if (child?.kind !== 'directory') {
    child = createDirNode()
    dir.children.set(head, child)
  }
  insertBinaryFile(child, tail, bytes)
}

/** Replace File-backed nodes with text or binary snapshots (for IDB + reads). */
export async function materializeFileContents(dir: EntriesDirNode, pathPrefix = ''): Promise<void> {
  const tasks: Promise<void>[] = []

  const visit = (node: EntriesNode, relativePath: string) => {
    if (node.kind === 'file') {
      if (node.content !== undefined || node.bytes) return
      if (!node.file) {
        node.content = ''
        return
      }
      const file = node.file
      const binary = isBinaryPreviewPath(relativePath) || isBinaryPreviewPath(file.name)
      tasks.push(
        (binary ? file.arrayBuffer().then((buf) => new Uint8Array(buf)) : file.text()).then(
          (payload) => {
            if (binary) {
              node.bytes = payload as Uint8Array
            } else {
              node.content = payload as string
            }
            node.file = undefined
          }
        )
      )
      return
    }
    for (const [name, child] of node.children) {
      visit(child, relativePath ? `${relativePath}/${name}` : name)
    }
  }

  visit(dir, pathPrefix)
  await Promise.all(tasks)
}
