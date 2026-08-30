import type { DirEntry } from './types'

export type EntriesFileNode = {
  kind: 'file'
  /** In-memory / IDB snapshot (text files). */
  content?: string
  /** Binary snapshot (images, PDFs, …). Prefer over decoding as UTF-8. */
  bytes?: Uint8Array
  /** Fresh from `<input webkitdirectory>` until materialized. */
  file?: File
}
export type EntriesDirNode = { kind: 'directory'; children: Map<string, EntriesNode> }
export type EntriesNode = EntriesFileNode | EntriesDirNode

export function createDirNode(): EntriesDirNode {
  return { kind: 'directory', children: new Map() }
}

/** Build a directory tree from `<input webkitdirectory>` FileList (strips the top folder name). */
export function buildTreeFromFileList(files: FileList | File[]): {
  rootName: string
  root: EntriesDirNode
} {
  const root = createDirNode()
  let rootName = 'project'

  for (const file of Array.from(files)) {
    const rel = (file.webkitRelativePath || file.name).replace(/\\/g, '/')
    const parts = rel.split('/').filter(Boolean)
    const top = parts[0]
    if (!top) continue
    rootName = top
    const rest = parts.slice(1)
    if (rest.length === 0) continue
    insertFile(root, rest, file)
  }

  return { rootName, root }
}

function insertFile(dir: EntriesDirNode, parts: string[], file: File): void {
  if (parts.length === 0) return
  const [head, ...tail] = parts
  if (!head || head === '.' || head === '..') {
    throw new Error(`Invalid path segment in ${file.webkitRelativePath || file.name}`)
  }
  if (tail.length === 0) {
    dir.children.set(head, { kind: 'file', file })
    return
  }
  let child = dir.children.get(head)
  if (child?.kind !== 'directory') {
    child = createDirNode()
    dir.children.set(head, child)
  }
  insertFile(child, tail, file)
}

export function walkDir(dir: EntriesDirNode, relative: string): EntriesDirNode | null {
  if (!relative) return dir
  let current: EntriesDirNode = dir
  for (const part of relative.split('/')) {
    if (!part || part === '.') continue
    if (part === '..') return null
    const next = current.children.get(part)
    if (next?.kind !== 'directory') return null
    current = next
  }
  return current
}

export function walkNode(dir: EntriesDirNode, relative: string): EntriesNode | null {
  if (!relative) return dir
  const parts = relative.split('/').filter(Boolean)
  let current: EntriesNode = dir
  for (const part of parts) {
    if (current.kind !== 'directory') return null
    const next = current.children.get(part)
    if (!next) return null
    current = next
  }
  return current
}

/** Prefer a `.4DProject` in the root, else under `Project/`. */
export function findFourDProjectRelative(root: EntriesDirNode): string | null {
  for (const [name, child] of root.children) {
    if (child.kind === 'file' && /\.4dproject$/i.test(name)) return name
  }
  const projectDir = root.children.get('Project')
  if (projectDir?.kind === 'directory') {
    for (const [name, child] of projectDir.children) {
      if (child.kind === 'file' && /\.4dproject$/i.test(name)) return `Project/${name}`
    }
  }
  return null
}

export function listDirEntries(dir: EntriesDirNode): DirEntry[] {
  const entries: DirEntry[] = []
  for (const [name, child] of dir.children) {
    entries.push({
      name,
      kind: child.kind === 'directory' ? 'directory' : 'file',
    })
  }
  entries.sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === 'directory' ? -1 : 1
    return a.name.localeCompare(b.name)
  })
  return entries
}

export async function readFileNodeText(node: EntriesFileNode): Promise<string> {
  if (node.content !== undefined) return node.content
  if (node.file) {
    const text = await node.file.text()
    node.content = text
    node.file = undefined
    return text
  }
  if (node.bytes) {
    return new TextDecoder('utf-8', { fatal: false }).decode(node.bytes)
  }
  return ''
}

/** Read raw bytes for previews (img/pdf) and size probes. */
export async function readFileNodeBytes(
  node: EntriesFileNode,
  options?: { requireOriginalBinary?: boolean }
): Promise<Uint8Array> {
  if (node.bytes) return node.bytes
  if (node.file) {
    const bytes = new Uint8Array(await node.file.arrayBuffer())
    node.bytes = bytes
    node.file = undefined
    return bytes
  }
  if (node.content !== undefined) {
    // Size probes and text/hex views can use UTF-8. Image/PDF preview needs the
    // original bytes — those are lost if the file was snapshotted as text only.
    if (options?.requireOriginalBinary) {
      throw new Error('BINARY_NEEDS_REOPEN')
    }
    return new TextEncoder().encode(node.content)
  }
  return new Uint8Array()
}

/** Ensure directory path exists under root; returns the dir node. */
export function ensureDir(root: EntriesDirNode, relative: string): EntriesDirNode {
  if (!relative) return root
  let current = root
  for (const part of relative.split('/').filter(Boolean)) {
    if (part === '.' || part === '..') {
      throw new Error(`Invalid path segment: ${part}`)
    }
    let child = current.children.get(part)
    if (!child) {
      child = createDirNode()
      current.children.set(part, child)
    } else if (child.kind !== 'directory') {
      throw new Error(`Not a directory: ${part}`)
    }
    current = child
  }
  return current
}

/** Write / create a text file under root (creates parent dirs). */
export function writeFileNode(root: EntriesDirNode, relative: string, content: string): void {
  const parts = relative.split('/').filter(Boolean)
  const fileName = parts.at(-1)
  if (!fileName) throw new Error('Invalid file path')
  const parentRel = parts.slice(0, -1).join('/')
  const parent = ensureDir(root, parentRel)
  parent.children.set(fileName, { kind: 'file', content })
}

export function removeNode(root: EntriesDirNode, relative: string): boolean {
  if (!relative) throw new Error('Cannot remove project root')
  const parts = relative.split('/').filter(Boolean)
  const name = parts.at(-1)
  if (!name) return false
  const parentRel = parts.slice(0, -1).join('/')
  const parent = walkDir(root, parentRel)
  if (!parent) return false
  return parent.children.delete(name)
}

export function renameNode(root: EntriesDirNode, fromRel: string, toRel: string): void {
  if (!fromRel || !toRel) throw new Error('Invalid rename paths')
  if (fromRel === toRel) return
  if (toRel.startsWith(`${fromRel}/`)) {
    throw new Error('Cannot move a folder into itself')
  }
  const node = walkNode(root, fromRel)
  if (!node) throw new Error(`Not found: ${fromRel}`)
  const cloned = cloneNode(node)
  if (!removeNode(root, fromRel)) throw new Error(`Failed to remove: ${fromRel}`)
  const parts = toRel.split('/').filter(Boolean)
  const name = parts.at(-1)
  if (!name) throw new Error(`Invalid rename target: ${toRel}`)
  const parentRel = parts.slice(0, -1).join('/')
  const parent = ensureDir(root, parentRel)
  if (parent.children.has(name)) {
    throw new Error(`Already exists: ${toRel}`)
  }
  parent.children.set(name, cloned)
}

export function copyNode(root: EntriesDirNode, fromRel: string, toRel: string): void {
  if (!fromRel || !toRel) throw new Error('Invalid copy paths')
  const node = walkNode(root, fromRel)
  if (!node) throw new Error(`Not found: ${fromRel}`)
  const cloned = cloneNode(node)
  const parts = toRel.split('/').filter(Boolean)
  const name = parts.at(-1)
  if (!name) throw new Error(`Invalid copy target: ${toRel}`)
  const parentRel = parts.slice(0, -1).join('/')
  const parent = ensureDir(root, parentRel)
  if (parent.children.has(name)) {
    throw new Error(`Already exists: ${toRel}`)
  }
  parent.children.set(name, cloned)
}

function cloneNode(node: EntriesNode): EntriesNode {
  if (node.kind === 'file') {
    return {
      kind: 'file',
      content: node.content,
      bytes: node.bytes ? new Uint8Array(node.bytes) : undefined,
      file: node.file,
    }
  }
  const children = new Map<string, EntriesNode>()
  for (const [name, child] of node.children) {
    children.set(name, cloneNode(child))
  }
  return { kind: 'directory', children }
}
