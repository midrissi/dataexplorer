import type { ComponentType } from 'react'
import type { ConfigurationChangeEvent } from './configuration'
import type { Disposable } from './disposable'
import type { LspService } from './lsp'
import type { Uri } from './uri'

export type {
  LanguageServerContribution,
  LspLanguageProvider,
  LspProjectActivationContext,
  LspService,
} from './lsp'

export interface OutputChannel {
  readonly name: string
  append(value: string): void
  appendLine(value: string): void
  clear(): void
  show(): void
}

export interface OutputService {
  createOutputChannel(name: string): OutputChannel
  getOutputChannel(name: string): OutputChannel | undefined
}

export interface ExtensionContext {
  subscriptions: Disposable[]
  workspace: WorkspaceService
  window: WindowService
  commands: CommandsService
  documents: DocumentService
  project: ProjectService
  fs: FileSystemService
  lsp: LspService
  debug: DebugService
  ai: AiService
  configuration: ConfigurationService
  settings: SettingsService
  output: OutputService
  /** Host / desktop environment helpers (may be no-ops in the browser shell). */
  env: ExtensionEnv
}

export interface ExtensionEnv {
  discoverTool4d(): Promise<{ path: string | null; version?: string }>
  validateTool4dPath(path: string): Promise<boolean>
}

export interface CommandsService {
  registerCommand(id: string, handler: (...args: unknown[]) => unknown): Disposable
  executeCommand(id: string, ...args: unknown[]): Promise<unknown>
}

export interface WorkspaceService {
  onDidOpenProject: Event<ProjectInfo>
  onDidCloseProject: Event<void>
  getProject(): ProjectInfo | null
  openProject(projectFilePath: string): Promise<ProjectInfo>
  closeProject(): Promise<void>
}

export interface WindowService {
  showInformationMessage(message: string): void
  showErrorMessage(message: string): void
  registerEditorProvider(
    contributionId: string,
    component: ComponentType<EditorPaneProps>
  ): Disposable
  registerViewProvider(
    location: 'sidebar' | 'panel',
    viewId: string,
    component: ComponentType<ViewPaneProps>
  ): Disposable
  openEditor(uri: Uri, options?: OpenDocumentOptions): Promise<void>
  /** Re-open an already open document with a different editor and/or language. */
  reopenEditor(uri: Uri, options?: OpenDocumentOptions): Promise<void>
  /**
   * Publish or update a status-bar item. Empty `text` removes the item.
   * Prefer declaring the slot in `contributes.statusBar` for alignment/priority defaults.
   */
  setStatusBarItem(id: string, text: string, options?: StatusBarItemOptions): Disposable
  showPanel(id: string): void
}

export type StatusBarAlignment = 'left' | 'right'
export type StatusBarSeverity = 'default' | 'info' | 'warning' | 'error'

export interface StatusBarItemOptions {
  alignment?: StatusBarAlignment
  /** Higher shows farther toward the outer edge. */
  priority?: number
  severity?: StatusBarSeverity
  tooltip?: string
}

/** Snapshot stored by the workbench for rendering. */
export interface StatusBarItem {
  id: string
  text: string
  alignment: StatusBarAlignment
  priority: number
  severity: StatusBarSeverity
  tooltip?: string
}

export interface OpenDocumentOptions {
  preview?: boolean
  selection?: { startLine: number; startColumn: number }
  /** Language mode for the document (e.g. `4d`, `json`, `plaintext`). */
  languageId?: string
  /** Editor contribution id (e.g. `4d.method`, `workbench.text`). */
  editorId?: string
  /** Target editor group id (defaults to the active group). */
  groupId?: string
}

export interface EditorPaneProps {
  document: EditorDocument
  onChange: (value: string) => void
  onSave: () => void | Promise<void>
  viewState?: unknown
  onViewStateChange?: (state: unknown) => void
  /** Editor group id — use with `monacoModelUri` so split panes do not share one Monaco model. */
  groupId?: string
}

export interface ViewPaneProps {
  project: ProjectInfo | null
}

export interface DocumentService {
  onDidChange: Event<DocumentChangeEvent>
  get(uri: Uri): EditorDocument | undefined
  open(uri: Uri, options?: Pick<OpenDocumentOptions, 'languageId'>): Promise<EditorDocument>
  /** Change the language mode of an open document. */
  setLanguageId(uri: Uri, languageId: string): Promise<void>
  save(uri: Uri): Promise<void>
  saveAll(): Promise<void>
  applyEdit(uri: Uri, newContent: string): Promise<void>
  getActiveDocument(): EditorDocument | undefined
  setActiveDocument(uri: Uri): void
  /**
   * Mark open documents under `path` (file or directory) as deleted from disk.
   * Tabs stay open so Save can recreate the file(s).
   */
  markDeletedMatchingPath(path: string): void
}

export interface EditorDocument {
  uri: Uri
  languageId: string
  content: string
  isDirty: boolean
  version: number
  /** True when the buffer is open but the file no longer exists on disk. */
  deletedFromDisk?: boolean
}

export interface DocumentChangeEvent {
  uri: Uri
  content: string
  isDirty: boolean
  deletedFromDisk?: boolean
}

export interface ProjectService {
  getInfo(): ProjectInfo | null
  getTree(): ProjectTreeNode[]
  refresh(): Promise<void>
  resolveRelativePath(relativePath: string): string | null
}

export interface ProjectInfo {
  /** Database folder (parent of `Project/` when using standard layout). */
  rootPath: string
  /** Folder containing the `.4DProject` file and `Sources/`. */
  projectDir: string
  projectFilePath: string
  name: string
  sourcesPath: string
}

export interface ProjectTreeNode {
  id: string
  name: string
  path: string
  kind: 'file' | 'directory'
  children?: ProjectTreeNode[]
}

export interface FileSystemService {
  readTextFile(path: string): Promise<string>
  writeTextFile(path: string, content: string): Promise<void>
  exists(path: string): Promise<boolean>
  mkdir(path: string, options?: { recursive?: boolean }): Promise<void>
  remove(path: string, options?: { recursive?: boolean }): Promise<void>
  rename(from: string, to: string): Promise<void>
  copy(from: string, to: string): Promise<void>
  watch(path: string, callback: (event: FileChangeEvent) => void): Disposable
}

export type FileChangeType = 'created' | 'changed' | 'deleted'

export interface FileChangeEvent {
  path: string
  type: FileChangeType
}

export interface LspStartOptions {
  projectFilePath: string
  tool4dPath?: string
}

export interface LspSession {
  sessionId: string
  port: number
  /** True when an existing native tool4d process was reused (e.g. after IDE reload). */
  reused?: boolean
}

export interface LspSessionInfo {
  sessionId: string
  projectFilePath: string
  port: number
  alive: boolean
}

export interface LspDiagnostic {
  message: string
  severity: 'error' | 'warning' | 'info' | 'hint'
  range: {
    start: { line: number; character: number }
    end: { line: number; character: number }
  }
}

export interface DebugLaunchConfig {
  type: '4d'
  request: 'launch' | 'attach'
  name: string
  project?: string
  program?: string
  exec?: string
  port?: number
  execArgs?: string[]
}

export interface DebugAdapterSession {
  sessionId: string
  port: number
}

export interface DebugService {
  start(config: DebugLaunchConfig): Promise<DebugAdapterSession>
  stop(sessionId: string): Promise<void>
  sendRequest(sessionId: string, command: string, arguments_?: unknown): Promise<unknown>
  onEvent(sessionId: string, handler: (event: unknown) => void): Disposable
}

export interface CatalogSummary {
  tables: Array<{ name: string; fields: string[] }>
}

export interface AiApplyPatchOptions {
  uri: Uri
  patch: string
  preview?: boolean
}

export interface AiApplyPatchResult {
  ok: boolean
  error?: string
}

export interface AiToolDefinition {
  name: string
  description: string
  parameters: Record<string, unknown>
  execute: (args: Record<string, unknown>) => Promise<unknown>
}

export interface AiService {
  registerTool(tool: AiToolDefinition): Disposable
  chat(messages: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>): Promise<string>
  applyPatch(options: AiApplyPatchOptions): Promise<AiApplyPatchResult>
  getCatalogSummary(): Promise<CatalogSummary | null>
}

export interface ConfigurationService {
  get<T = unknown>(key: string): T
  update(key: string, value: unknown): Promise<void>
  onDidChangeConfiguration(listener: (event: ConfigurationChangeEvent) => void): Disposable
}

export interface SettingsSectionProps {
  extensionId: string
}

export interface SettingsService {
  registerSection(sectionId: string, component: ComponentType<SettingsSectionProps>): Disposable
}

export type Event<T> = (listener: (event: T) => void) => Disposable
