import type {
  EditorDocument,
  FileSystemService,
  ProjectInfo,
  ProjectTreeNode,
  Uri,
} from '@4d/ide-extension-api'
import { createUri } from '@4d/ide-extension-api'
import { isLikelyBinaryPath } from './binary-content'
import { inferLanguageId } from './language-id'
import { isBinaryPreviewPath } from './media-preview'
import { normalizeExcludeGlobs } from './path-exclusion'
import { pruneExcludedFromTree } from './prune-excluded-tree'
import { isTooLargeForTextEditor } from './text-editor-limits'
import { buildVirtualExplorerTree } from './virtual-explorer-tree'

const SOURCES_DIR = 'Sources'

export interface ProjectManagerOptions {
  fs: FileSystemService
  /** When omitted, default exclude globs from path-exclusion are used. */
  getExcludeGlobs?: () => readonly string[]
  /** Extension-contributed virtual folders (`contributes.explorerFolders`). */
  getContributedExplorerFolders?: () => readonly import('./virtual-explorer-tree').ContributedVirtualFolder[]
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
    const excludeGlobs = this.getExcludeGlobs()
    this.tree = await buildVirtualExplorerTree(this.options.fs, this.project, excludeGlobs, {
      contributedEntries: this.options.getContributedExplorerFolders?.() ?? [],
    })
  }

  /**
   * Hide newly excluded paths by filtering the current tree (no directory listing).
   * Call this when exclude globs were only added; removals still need {@link refresh}.
   */
  /**
   * Hide newly excluded paths by filtering the current tree (no directory listing).
   * Pass `onlyPatterns` (the delta) so we do not re-test every default glob on every node.
   */
  applyExcludeGlobs(onlyPatterns?: readonly string[]): void {
    if (!this.project) {
      this.tree = []
      return
    }
    const globs = onlyPatterns?.length ? onlyPatterns : this.getExcludeGlobs()
    this.tree = pruneExcludedFromTree(this.tree, globs)
  }

  private getExcludeGlobs(): readonly string[] {
    const fromOptions = this.options.getExcludeGlobs?.()
    return normalizeExcludeGlobs(fromOptions)
  }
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

  private async probeByteSize(path: string): Promise<number | undefined> {
    try {
      return await this.fs.getFileSize?.(path)
    } catch {
      return undefined
    }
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
    let tooLargeForText = false
    let byteSize: number | undefined
    if (options?.content !== undefined) {
      content = options.content
      virtual = true
    } else if (isBinaryPreviewPath(uri.path) || isLikelyBinaryPath(uri.path)) {
      // Binary / media: do not decode as UTF-8 (would throw or corrupt). Editors
      // show a notice / hex view, or force a lossy text decode on demand.
      content = ''
      const size = await this.probeByteSize(uri.path)
      if (size != null) {
        byteSize = size
        // Oversized binaries still cannot open in the text editor — surface that notice.
        if (isTooLargeForTextEditor(size)) tooLargeForText = true
      }
    } else {
      const size = await this.probeByteSize(uri.path)
      if (size != null && isTooLargeForTextEditor(size)) {
        content = ''
        tooLargeForText = true
        byteSize = size
      } else {
        content = await this.fs.readTextFile(uri.path)
        byteSize = size
      }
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
      tooLargeForText: tooLargeForText || undefined,
      byteSize,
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
    if (
      !doc ||
      doc.virtual ||
      doc.isDirty ||
      isBinaryPreviewPath(uri.path) ||
      isLikelyBinaryPath(uri.path)
    )
      return undefined
    try {
      const size = await this.probeByteSize(uri.path)
      if (size != null && isTooLargeForTextEditor(size)) {
        if (
          doc.content === '' &&
          doc.tooLargeForText &&
          doc.byteSize === size &&
          !doc.deletedFromDisk
        ) {
          return undefined
        }
        doc.content = ''
        doc.tooLargeForText = true
        doc.byteSize = size
        doc.isDirty = false
        doc.deletedFromDisk = false
        doc.version += 1
        return doc
      }
      const content = await this.fs.readTextFile(uri.path)
      if (content === doc.content && !doc.deletedFromDisk && !doc.tooLargeForText) return undefined
      doc.content = content
      doc.tooLargeForText = false
      doc.byteSize = size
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
    if (
      doc.virtual ||
      doc.tooLargeForText ||
      isBinaryPreviewPath(uri.path) ||
      isLikelyBinaryPath(uri.path)
    ) {
      // Never write virtual buffers, oversized placeholders, or binary stubs to disk.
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
      if (
        doc.virtual ||
        doc.tooLargeForText ||
        isBinaryPreviewPath(doc.uri.path) ||
        isLikelyBinaryPath(doc.uri.path)
      ) {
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

  /** Drop open buffers at or under `absolutePath`. */
  closeMatchingPath(absolutePath: string): void {
    const normalized = absolutePath.replace(/\\/g, '/').replace(/\/+$/, '')
    const prefix = `${normalized}/`
    for (const path of [...this.documents.keys()]) {
      if (path !== normalized && !path.startsWith(prefix)) continue
      this.documents.delete(path)
      if (this.activeUri?.path === path) this.activeUri = null
    }
  }

  /** Drop all open buffers (e.g. when closing or switching projects). */
  closeAll(): void {
    this.documents.clear()
    this.activeUri = null
  }
}

export function pathToUri(path: string): Uri {
  return createUri(path.replace(/\\/g, '/'))
}
