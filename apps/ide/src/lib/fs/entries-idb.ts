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

export function flattenTreeToFiles(dir: EntriesDirNode, prefix = ''): SerializedBrowserFile[] {
  const out: SerializedBrowserFile[] = []
  for (const [name, child] of dir.children) {
    const path = prefix ? `${prefix}/${name}` : name
    if (child.kind === 'file') {
      out.push({ path, content: fileContent(child) })
    } else {
      out.push(...flattenTreeToFiles(child, path))
    }
  }
  return out
}

export function buildTreeFromSerializedFiles(files: SerializedBrowserFile[]): EntriesDirNode {
  const root = createDirNode()
  for (const file of files) {
    const parts = file.path.replace(/\\/g, '/').split('/').filter(Boolean)
    if (parts.length === 0) continue
    insertContentFile(root, parts, file.content)
  }
  return root
}

function fileContent(node: EntriesFileNode): string {
  return node.content ?? ''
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

/** Replace File-backed nodes with UTF-8 text snapshots (for IDB + reads). */
export async function materializeFileContents(dir: EntriesDirNode): Promise<void> {
  const tasks: Promise<void>[] = []

  const visit = (node: EntriesNode) => {
    if (node.kind === 'file') {
      if (node.content !== undefined) return
      if (!node.file) {
        node.content = ''
        return
      }
      const file = node.file
      tasks.push(
        file.text().then((text) => {
          node.content = text
          node.file = undefined
        })
      )
      return
    }
    for (const child of node.children.values()) visit(child)
  }

  visit(dir)
  await Promise.all(tasks)
}
