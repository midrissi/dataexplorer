import type { EditorDocument, FileSystemService, ProjectInfo, ProjectTreeNode, Uri } from '@4d/ide-extension-api'
import { createUri } from '@4d/ide-extension-api'
import { inferLanguageId } from './language-id'

const SOURCES_DIR = 'Sources'

export interface ProjectManagerOptions {
  fs: FileSystemService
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
    return `${this.project.projectDir}/${normalized}`.replace(/\\/g, '/')
  }

  async openProject(projectFilePath: string): Promise<ProjectInfo> {
    const normalized = projectFilePath.replace(/\\/g, '/')
    const projectDir = normalized.replace(/\/[^/]+\.4dproject$/i, '')
    const name = normalized.split('/').pop()?.replace(/\.4dproject$/i, '') ?? 'Project'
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
    const projectDir = this.project.projectDir.replace(/\\/g, '/')
    this.tree = await buildTree(this.options.fs, projectDir, projectDir)
  }
}

async function buildTree(
  fs: FileSystemService,
  rootDir: string,
  currentDir: string,
): Promise<ProjectTreeNode[]> {
  const entries = await listDir(fs, currentDir)
  const nodes: ProjectTreeNode[] = []

  for (const entry of entries) {
    const fullPath = `${currentDir}/${entry.name}`.replace(/\\/g, '/')
    const relativeId = fullPath.slice(rootDir.length + 1)
    if (entry.kind === 'directory') {
      const children = await buildTree(fs, rootDir, fullPath)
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
  dirPath: string,
): Promise<Array<{ name: string; kind: 'file' | 'directory' }>> {
  const listFn = (fs as FileSystemService & { listDir?(path: string): Promise<Array<{ name: string; kind: 'file' | 'directory' }>> }).listDir
  if (listFn) {
    return listFn(dirPath)
  }
  return []
}

export class DocumentManager {
  private readonly documents = new Map<string, EditorDocument>()
  private activeUri: Uri | null = null

  constructor(private readonly fs: FileSystemService) {}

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

  async open(uri: Uri): Promise<EditorDocument> {
    const existing = this.documents.get(uri.path)
    if (existing) return existing

    const content = await this.fs.readTextFile(uri.path)
    const doc: EditorDocument = {
      uri,
      languageId: inferLanguageId(uri.path),
      content,
      isDirty: false,
      version: 1,
    }
    this.documents.set(uri.path, doc)
    return doc
  }

  update(uri: Uri, content: string): EditorDocument {
    const doc = this.documents.get(uri.path)
    if (!doc) throw new Error(`Document not open: ${uri.path}`)
    doc.content = content
    doc.isDirty = true
    doc.version += 1
    return doc
  }

  async save(uri: Uri): Promise<void> {
    const doc = this.documents.get(uri.path)
    if (!doc) throw new Error(`Document not open: ${uri.path}`)
    await this.fs.writeTextFile(uri.path, doc.content)
    doc.isDirty = false
  }

  async saveAll(): Promise<void> {
    for (const doc of this.documents.values()) {
      if (doc.isDirty) {
        await this.fs.writeTextFile(doc.uri.path, doc.content)
        doc.isDirty = false
      }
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
