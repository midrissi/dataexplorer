import type { ComponentType, ReactNode } from 'react'
import type {
  ConfigurationChangeEvent,
  ConfigurationInspectResult,
  ConfigurationTarget,
} from './configuration'
import type { DiagnosticsService } from './diagnostics'
import type { Disposable } from './disposable'
import type { FileDecorationProvider } from './file-decoration'
import type { FileValidationService } from './file-validation'
import type { LspService } from './lsp'
import type { Uri } from './uri'

export type {
  FileDecoration,
  FileDecorationColor,
  FileDecorationProvider,
} from './file-decoration'
export type {
  LanguageServerContribution,
  LspLanguageProvider,
  LspProjectActivationContext,
  LspService,
} from './lsp'

export interface OutputChannel {
  readonly name: string
  append(value: string, kind?: string, payload?: unknown): void
  appendLine(value: string, kind?: string, payload?: unknown): void
  clear(): void
  show(): void
}

export interface OutputService {
  createOutputChannel(name: string): OutputChannel
  getOutputChannel(name: string): OutputChannel | undefined
}

/** A live integrated-terminal session (PTY-backed on desktop). */
export interface Terminal {
  readonly id: string
  readonly name: string
  sendText(text: string, addNewLine?: boolean): void
  show(preserveFocus?: boolean): void
  hide(): void
  dispose(): void
}

export interface CreateTerminalOptions {
  name?: string
  shellPath?: string
  shellArgs?: string[]
  /** Absolute cwd; defaults to the open project root. */
  cwd?: string
  /** Spawn from a `contributes.terminal.profiles` id (or a registered provider). */
  profileId?: string
}

export interface TerminalProfileProviderResult {
  shell?: string
  args?: string[]
  cwd?: string
  name?: string
}

export interface TerminalProfileProvider {
  provide(): Promise<TerminalProfileProviderResult | undefined>
}

export interface TerminalService {
  createTerminal(options?: CreateTerminalOptions): Promise<Terminal>
  getActiveTerminal(): Terminal | undefined
  getTerminals(): Terminal[]
  onDidOpenTerminal: Event<Terminal>
  onDidCloseTerminal: Event<Terminal>
  /** Dynamic spawn details for a `contributes.terminal.profiles` id. */
  registerProfileProvider(profileId: string, provider: TerminalProfileProvider): Disposable
}

export interface ExtensionContext {
  subscriptions: Disposable[]
  /**
   * Absolute install root for this extension (unpacked folder or extracted `.4de` cache).
   * Empty string when unknown (e.g. some builtins).
   */
  extensionPath: string
  workspace: WorkspaceService
  window: WindowService
  commands: CommandsService
  documents: DocumentService
  project: ProjectService
  fs: FileSystemService
  process: ProcessService
  /** SCM contribution runtime (commit-message providers, …). */
  scm: ScmService
  lsp: LspService
  debug: DebugService
  configuration: ConfigurationService
  settings: SettingsService
  output: OutputService
  /** Integrated terminal (desktop PTY). Prefer `contributes.terminal.profiles` for named shells. */
  terminal: TerminalService
  /** Extension-local message catalog (`manifest.messages` + runtime register). */
  i18n: ExtensionI18nService
  /** Host / desktop environment helpers (may be no-ops in the browser shell). */
  env: ExtensionEnv
  /**
   * AI packs contributed by extensions (skills / rules / prompts).
   * Agents such as Cline aggregate packs from every enabled extension.
   */
  ai: AiService
  /** Validate agent-generated files using extension-contributed providers. */
  fileValidation: FileValidationService
  /** Problems / diagnostics contributed by LSP and extensions. */
  diagnostics: DiagnosticsService
}

/** One file inside an embedded (in-memory) AI pack. */
export interface AiPackFile {
  /** Path relative to the pack root (`rules/02-roles-json.md`, `skills/roles/SKILL.md`). */
  relativePath: string
  content: string
}

/** Resolved pack descriptor for agents / Extension Manager. */
export interface AiPackDescriptor {
  id: string
  extensionId: string
  priority: number
  /** Absolute directory when the pack is on disk (user / unpacked / extracted). */
  rootPath?: string
  /** In-memory files when registered via `contributePack` (builtins). */
  files?: readonly AiPackFile[]
}

export interface ContributeAiPackInput {
  id: string
  priority?: number
  files: readonly AiPackFile[]
}

export interface AiService {
  /** All packs from enabled extensions (declared + embedded). */
  listPacks(): AiPackDescriptor[]
  /**
   * Register an embedded pack from `activate` (typical for builtins that use
   * Vite `import.meta.glob('…/ai/**', { query: '?raw' })`).
   */
  contributePack(pack: ContributeAiPackInput): Disposable
  /**
   * Materialize embedded packs to a cache dir and return absolute pack roots
   * (disk packs + cache), sorted by priority descending. For Cline sidecar env.
   */
  resolvePackRootsForSidecar(): Promise<string[]>
}

export interface ExtensionI18nService {
  /** Translate a key from this extension’s message catalog (falls back to `en`, then the key). */
  t(key: string, params?: Record<string, string>): string
  /** Merge additional messages (e.g. lazy-loaded locales). */
  register(catalog: import('./contributions').ExtensionMessageCatalog): Disposable
}

/** One row in an extension-owned command-palette submode. */
export interface PalettePickItem {
  id: string
  label: string
  description?: string
  /** Group header (e.g. Local / Remotes). */
  group?: string
  /** Lucide icon id (`check`, `git-branch`). */
  icon?: string
}

export interface PaletteModeProvider {
  provideItems(query: string): PalettePickItem[] | Promise<PalettePickItem[]>
  accept(item: PalettePickItem): void | Promise<void>
}

export interface ProcessRunOptions {
  /**
   * Allowlisted program: `git`, or an absolute path under this extension’s
   * install root (`ctx.extensionPath` / `contributes.executables`).
   */
  program: string
  args: string[]
  /** Absolute working directory. */
  cwd: string
  /** Kill after this many ms (default 30000, max 120000). */
  timeoutMs?: number
}

export interface ProcessRunResult {
  stdout: string
  stderr: string
  exitCode: number
}

export interface ProcessSpawnOptions {
  /**
   * Absolute path under `ctx.extensionPath`, or a `contributes.executables` id
   * (resolved by the host to an absolute path).
   */
  program: string
  args?: string[]
  /** Absolute working directory. Defaults to the open project root when omitted. */
  cwd?: string
  env?: Record<string, string>
}

export interface ProcessHandle {
  readonly id: string
  kill(): Promise<void>
  onExit: Event<{ exitCode: number }>
}

export interface ProcessService {
  run(options: ProcessRunOptions): Promise<ProcessRunResult>
  /**
   * Start a long-running allowlisted process (extension executable).
   * Desktop only. Dispose / `kill` on deactivate.
   */
  spawn(options: ProcessSpawnOptions): Promise<ProcessHandle>
  /** Resolve a `contributes.executables` id to an absolute path (or null). */
  resolveExecutable(id: string): string | null
}

/** Context passed to SCM commit-message providers. */
export interface ScmCommitMessageContext {
  staged: Array<{ path: string; status: string }>
  /** `git diff --cached` (or empty). */
  stagedDiff: string
  currentMessage: string
}

export interface ScmCommitMessageProvider {
  provideCommitMessage(
    context: ScmCommitMessageContext,
    signal?: AbortSignal
  ): Promise<string | undefined>
}

export interface ScmCommitMessageProviderEntry {
  id: string
  extensionId: string
  title: string
  priority: number
  provider: ScmCommitMessageProvider
}

export interface ScmService {
  /**
   * Bind a provider for a `contributes.scm.commitMessage` id.
   * Git shows Generate when at least one provider is registered.
   */
  registerCommitMessageProvider(id: string, provider: ScmCommitMessageProvider): Disposable
}

export interface ExtensionEnv {
  discoverTool4d(): Promise<{ path: string | null; version?: string }>
  validateTool4dPath(path: string): Promise<boolean>
  /** Desktop: open a file picker for the tool4d binary / app bundle. */
  pickTool4dFile(): Promise<string | null>
  /**
   * WebView-safe URL for a local file (Tauri asset protocol).
   * Returns null when unavailable (e.g. browser-only shell).
   */
  getFileUrl(path: string): Promise<string | null>
  /** Open an http(s)/mailto link in the OS default browser. */
  openExternalUrl(url: string): Promise<void>
  /** Reveal a local path in Finder / File Explorer / Files. */
  revealInFileManager(path: string): Promise<void>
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
  showErrorMessage(
    message: string,
    options?: {
      id?: string
      /** Auto-dismiss ms; `0` keeps the toast until the user closes it. */
      duration?: number
      action?: { label: string; onClick: () => void; icon?: ReactNode }
    }
  ): void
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
  /**
   * Register a custom React control for a `contributes.statusBar` slot.
   * Takes precedence over `setStatusBarItem` text for the same id.
   */
  registerStatusBarItem(
    id: string,
    component: ComponentType,
    options?: Pick<StatusBarItemOptions, 'alignment' | 'priority'>
  ): Disposable
  showPanel(id: string): void
  /**
   * Set a numeric badge on a contributed sidebar/panel view (activity-bar tag).
   * Pass `null` / omit value `0` to clear. Extensions own badges for their view ids.
   */
  setViewBadge(viewId: string, badge: ViewBadge | null): Disposable
  /** Register explorer / tree file decorations (git status, etc.). */
  registerFileDecorationProvider(provider: FileDecorationProvider): Disposable
  /**
   * Bind a provider for a `contributes.paletteModes` id.
   * Opens via `workbench.openPaletteMode` with that id.
   */
  registerPaletteMode(modeId: string, provider: PaletteModeProvider): Disposable
}

/** Activity-bar / view badge contributed by an extension at runtime. */
export interface ViewBadge {
  /** Count of items; rendered compactly (`99+`, `1k+`, …) when large. */
  value: number
  tooltip?: string
  /** Visual tone for the activity-bar tag. */
  severity?: 'default' | 'warning' | 'error'
}

export type StatusBarAlignment = 'left' | 'right'
export type StatusBarSeverity = 'default' | 'info' | 'warning' | 'error'

export interface StatusBarItemOptions {
  alignment?: StatusBarAlignment
  /** Higher shows farther toward the outer edge. */
  priority?: number
  severity?: StatusBarSeverity
  tooltip?: string
  /** When set, the status item is clickable and runs this command id. */
  command?: string
}

/** Snapshot stored by the workbench for rendering. */
export interface StatusBarItem {
  id: string
  text: string
  alignment: StatusBarAlignment
  priority: number
  severity: StatusBarSeverity
  tooltip?: string
  command?: string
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
  /** When set, open with this buffer instead of (or if) reading from disk fails. */
  content?: string
  /** Tab title override (defaults to the file basename). */
  label?: string
}

/** Options for a document content change from a custom editor. */
export interface DocumentChangeOptions {
  /**
   * Merge with the previous history step when the key matches (e.g. typing in one field).
   * Host coalesces within a short window so keystrokes become a single undo step.
   */
  coalesce?: string
}

/**
 * Host-owned undo/redo status for editors with `documentHistory: true`.
 * Content history is recorded automatically on `onChange`; undo restores
 * content **and** the view state captured with that edit.
 */
export interface EditorHistory {
  readonly canUndo: boolean
  readonly canRedo: boolean
  /**
   * Increments on each undo/redo. Panes should re-apply `viewState` into local
   * UI when this changes (see `useSyncedEditorViewState`).
   */
  readonly generation: number
}

export interface EditorPaneProps {
  document: EditorDocument
  onChange: (value: string, options?: DocumentChangeOptions) => void
  onSave: () => void | Promise<void>
  viewState?: unknown
  onViewStateChange?: (state: unknown) => void
  /**
   * Present when the active editor contribution opted into `documentHistory`.
   * Call `onViewStateChange` **before** `onChange` when an edit also changes selection.
   */
  history?: EditorHistory
  /** Editor group id — use with `monacoModelUri` so split panes do not share one Monaco model. */
  groupId?: string
}

export interface ViewPaneProps {
  project: ProjectInfo | null
}

export interface DocumentService {
  onDidChange: Event<DocumentChangeEvent>
  get(uri: Uri): EditorDocument | undefined
  open(
    uri: Uri,
    options?: Pick<OpenDocumentOptions, 'languageId' | 'content'>
  ): Promise<EditorDocument>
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
  /** Drop open buffers under `path` (file or directory). */
  closeMatchingPath(path: string): void
}

export interface EditorDocument {
  uri: Uri
  languageId: string
  content: string
  isDirty: boolean
  version: number
  /** True when the buffer is open but the file no longer exists on disk. */
  deletedFromDisk?: boolean
  /**
   * True when the buffer was opened with explicit content (not loaded from disk),
   * e.g. git diffs / untitled-style editors. Skip disk existence checks.
   */
  virtual?: boolean
  /**
   * True when the on-disk file exceeds the text-editor size limit and content
   * was not loaded (empty placeholder). Prefer hex / external tools.
   */
  tooLargeForText?: boolean
  /** On-disk byte size when known (e.g. oversized or binary preview). */
  byteSize?: number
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
  /**
   * Filter the current explorer tree with exclude globs (no filesystem walk).
   * Prefer passing only newly added patterns so large trees stay responsive.
   */
  applyExcludeGlobs(onlyPatterns?: readonly string[]): void
  resolveRelativePath(relativePath: string): string | null
}

export interface ProjectInfo {
  /** Database package folder (parent of `Project/` when using standard layout). Explorer tree root. */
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
  /**
   * When `false`, the path does not exist on disk yet (ghost / placeholder).
   * Undefined or `true` means the entry exists.
   */
  exists?: boolean
  /** Optional i18n key for the displayed label (falls back to `name`). */
  labelKey?: string
}

export interface FileSystemService {
  readTextFile(path: string): Promise<string>
  writeTextFile(path: string, content: string): Promise<void>
  exists(path: string): Promise<boolean>
  /** Optional: on-disk size in bytes (used to skip loading huge text files). */
  getFileSize?(path: string): Promise<number>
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
  source?: string
  code?: string | number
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

export interface ConfigurationService {
  get<T = unknown>(key: string): T
  update(key: string, value: unknown, target?: ConfigurationTarget): Promise<void>
  inspect(key: string): ConfigurationInspectResult
  onDidChangeConfiguration(listener: (event: ConfigurationChangeEvent) => void): Disposable
}

export interface SettingsSectionProps {
  extensionId: string
}

export interface SettingsService {
  registerSection(sectionId: string, component: ComponentType<SettingsSectionProps>): Disposable
}

export type Event<T> = (listener: (event: T) => void) => Disposable
