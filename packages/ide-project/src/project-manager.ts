import type {
  EditorDocument,
  FileSystemService,
  ProjectInfo,
  ProjectTreeNode,
  Uri,
} from '@4d/ide-extension-api'
import { createUri } from '@4d/ide-extension-api'
import { inferLanguageId } from './language-id'
import { isBinaryPreviewPath } from './media-preview'
import { isPathExcluded, normalizeExcludeGlobs } from './path-exclusion'

const SOURCES_DIR = 'Sources'

export interface ProjectManagerOptions {
  fs: FileSystemService
  /** When omitted, default exclude globs from path-exclusion are used. */
  getExcludeGlobs?: () => readonly string[]
}

export class ProjectManager {
  private project: ProjectInfo | null = null
  private tree: ProjectTreeNode[] = []

  constructor(private readonly options: ProjectManagerOptions) {}

  getInfo(): ProjectInfo | null {
    return this.project
  }

  getTree(): ProjectTreeNode[] {
    return this.tree
  }

  resolveRelativePath(relativePath: string): string | null {
    if (!this.project) return null
    const normalized = relativePath.replace(/^[/\\]+/, '')
    const treeRoot = this.project.rootPath.replace(/\\/g, '/')
    return `${treeRoot}/${normalized}`.replace(/\\/g, '/')
  }

  async openProject(projectFilePath: string): Promise<ProjectInfo> {
    const normalized = projectFilePath.replace(/\\/g, '/')
    const projectDir = normalized.replace(/\/[^/]+\.4dproject$/i, '')
    const name =
      normalized
        .split('/')
        .pop()
        ?.replace(/\.4dproject$/i, '') ?? 'Project'
    const rootPath = projectDir.endsWith('/Project')
      ? projectDir.slice(0, -'/Project'.length)
      : projectDir
    const sourcesPath = `${projectDir}/${SOURCES_DIR}`.replace(/\\/g, '/')

    this.project = {
      rootPath,
      projectDir,
      projectFilePath: normalized,
      name,
      sourcesPath,
    }
    await this.refresh()
    return this.project
  }

  closeProject(): void {
    this.project = null
    this.tree = []
  }

  async refresh(): Promise<void> {
    if (!this.project) {
      this.tree = []
      return
    }
    const treeRoot = this.project.rootPath.replace(/\\/g, '/')
    const excludeGlobs = this.getExcludeGlobs()
    this.tree = await buildTree(this.options.fs, treeRoot, treeRoot, excludeGlobs)
  }

  private getExcludeGlobs(): readonly string[] {
    const fromOptions = this.options.getExcludeGlobs?.()
    return normalizeExcludeGlobs(fromOptions)
  }
}

async function buildTree(
  fs: FileSystemService,
  rootDir: string,
  currentDir: string,
  excludeGlobs: readonly string[]
): Promise<ProjectTreeNode[]> {
  const entries = await listDir(fs, currentDir)
  const nodes: ProjectTreeNode[] = []

  for (const entry of entries) {
    const fullPath = `${currentDir}/${entry.name}`.replace(/\\/g, '/')
    const relativeId = fullPath.slice(rootDir.length + 1)
    if (isPathExcluded(relativeId, excludeGlobs)) continue
    if (entry.kind === 'directory') {
      const children = await buildTree(fs, rootDir, fullPath, excludeGlobs)
      nodes.push({
        id: relativeId,
        name: entry.name,
        path: fullPath,
        kind: 'directory',
        children,
      })
    } else {
      nodes.push({
        id: relativeId,
        name: entry.name,
        path: fullPath,
        kind: 'file',
      })
    }
  }

  return nodes.sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === 'directory' ? -1 : 1
    return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
  })
}

async function listDir(
  fs: FileSystemService,
  dirPath: string
): Promise<Array<{ name: string; kind: 'file' | 'directory' }>> {
  const listFn = (
    fs as FileSystemService & {
      listDir?(path: string): Promise<Array<{ name: string; kind: 'file' | 'directory' }>>
    }
  ).listDir
  if (listFn) {
    return listFn(dirPath)
  }
  return []
}

export class DocumentManager {
  private readonly documents = new Map<string, EditorDocument>()
  private activeUri: Uri | null = null

  constructor(
    private readonly fs: FileSystemService,
    private readonly options?: {
      resolveLanguageId?: (path: string) => string
    }
  ) {}

  get(uri: Uri): EditorDocument | undefined {
    return this.documents.get(uri.path)
  }

  getActive(): EditorDocument | undefined {
    if (!this.activeUri) return undefined
    return this.get(this.activeUri)
  }

  setActive(uri: Uri): void {
    this.activeUri = uri
  }

  async open(
    uri: Uri,
    options?: { languageId?: string; content?: string }
  ): Promise<EditorDocument> {
    const existing = this.documents.get(uri.path)
    if (existing) {
      if (options?.languageId) this.applyLanguageId(existing, options.languageId)
      if (options?.content !== undefined && options.content !== existing.content) {
        existing.content = options.content
        existing.version += 1
      }
      if (options?.content !== undefined) existing.virtual = true
      return existing
    }

    let content: string
    let virtual = false
    if (options?.content !== undefined) {
      content = options.content
      virtual = true
    } else if (isBinaryPreviewPath(uri.path)) {
      // Binary media is previewed via file URL — do not decode as UTF-8.
      content = ''
    } else {
      content = await this.fs.readTextFile(uri.path)
    }
    const doc: EditorDocument = {
      uri,
      languageId:
        options?.languageId ??
        this.options?.resolveLanguageId?.(uri.path) ??
        inferLanguageId(uri.path),
      content,
      isDirty: false,
      version: 1,
      virtual: virtual || undefined,
    }
    this.documents.set(uri.path, doc)
    return doc
  }

  /** Restore unsaved buffer from a persisted session snapshot. */
  applySessionSnapshot(
    uri: Uri,
    snapshot: { content: string; isDirty: boolean; version: number; virtual?: boolean }
  ): EditorDocument {
    const doc = this.documents.get(uri.path)
    if (!doc) throw new Error(`Document not open: ${uri.path}`)
    doc.content = snapshot.content
    doc.isDirty = snapshot.isDirty
    doc.version = snapshot.version
    if (snapshot.virtual) doc.virtual = true
    return doc
  }

  setLanguageId(uri: Uri, languageId: string): EditorDocument {
    const doc = this.documents.get(uri.path)
    if (!doc) throw new Error(`Document not open: ${uri.path}`)
    this.applyLanguageId(doc, languageId)
    return doc
  }

  private applyLanguageId(doc: EditorDocument, languageId: string): void {
    if (doc.languageId === languageId) return
    doc.languageId = languageId
    doc.version += 1
  }

  update(uri: Uri, content: string): EditorDocument {
    const doc = this.documents.get(uri.path)
    if (!doc) throw new Error(`Document not open: ${uri.path}`)
    doc.content = content
    doc.isDirty = true
    doc.version += 1
    return doc
  }

  /** Mark an open document as missing on disk (keep buffer; Save recreates). */
  markDeletedFromDisk(uri: Uri): EditorDocument | undefined {
    const doc = this.documents.get(uri.path)
    if (!doc || doc.deletedFromDisk || doc.virtual) return doc
    doc.deletedFromDisk = true
    doc.isDirty = true
    doc.version += 1
    return doc
  }

  /** Mark every open document at or under `absolutePath` as deleted. */
  markDeletedMatchingPath(absolutePath: string): EditorDocument[] {
    const normalized = absolutePath.replace(/\\/g, '/').replace(/\/+$/, '')
    const prefix = `${normalized}/`
    const affected: EditorDocument[] = []
    for (const doc of this.documents.values()) {
      if (doc.virtual) continue
      const path = doc.uri.path
      if (path !== normalized && !path.startsWith(prefix)) continue
      if (doc.deletedFromDisk) continue
      doc.deletedFromDisk = true
      doc.isDirty = true
      doc.version += 1
      affected.push(doc)
    }
    return affected
  }

  clearDeletedFromDisk(uri: Uri): EditorDocument | undefined {
    const doc = this.documents.get(uri.path)
    if (!doc?.deletedFromDisk) return doc
    doc.deletedFromDisk = false
    doc.version += 1
    return doc
  }

  /**
   * Re-read disk into an open clean buffer. Skips dirty, virtual, and binary-preview docs.
   * Returns the doc when content (or deleted flag) changed; otherwise undefined.
   */
  async reloadFromDisk(uri: Uri): Promise<EditorDocument | undefined> {
    const doc = this.documents.get(uri.path)
    if (!doc || doc.virtual || doc.isDirty || isBinaryPreviewPath(uri.path)) return undefined
    try {
      const content = await this.fs.readTextFile(uri.path)
      if (content === doc.content && !doc.deletedFromDisk) return undefined
      doc.content = content
      doc.isDirty = false
      doc.deletedFromDisk = false
      doc.version += 1
      return doc
    } catch {
      return undefined
    }
  }

  async save(uri: Uri): Promise<void> {
    const doc = this.documents.get(uri.path)
    if (!doc) throw new Error(`Document not open: ${uri.path}`)
    if (doc.virtual || isBinaryPreviewPath(uri.path)) {
      // Never write virtual buffers or binary preview placeholders to disk.
      doc.isDirty = false
      return
    }
    await this.fs.writeTextFile(uri.path, doc.content)
    doc.isDirty = false
    doc.deletedFromDisk = false
  }

  async saveAll(): Promise<void> {
    for (const doc of this.documents.values()) {
      if (!doc.isDirty && !doc.deletedFromDisk) continue
      if (doc.virtual || isBinaryPreviewPath(doc.uri.path)) {
        doc.isDirty = false
        continue
      }
      await this.fs.writeTextFile(doc.uri.path, doc.content)
      doc.isDirty = false
      doc.deletedFromDisk = false
    }
  }

  async applyEdit(uri: Uri, newContent: string): Promise<void> {
    const doc = await this.open(uri)
    doc.content = newContent
    doc.isDirty = true
    doc.version += 1
  }

  listOpen(): EditorDocument[] {
    return [...this.documents.values()]
  }
}

export function pathToUri(path: string): Uri {
  return createUri(path.replace(/\\/g, '/'))
}
