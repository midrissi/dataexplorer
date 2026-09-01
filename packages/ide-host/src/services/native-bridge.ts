import type {
  DebugAdapterSession,
  DebugLaunchConfig,
  FileChangeEvent,
  LspDiagnostic,
  LspSession,
  LspSessionInfo,
  LspStartOptions,
} from '@4d/ide-extension-api'

/** Cursor position is in CSS pixels relative to the webview viewport. */
export type NativeFileDropEvent =
  | { type: 'enter'; paths: string[]; x: number; y: number }
  | { type: 'over'; x: number; y: number }
  | { type: 'drop'; paths: string[]; x: number; y: number }
  | { type: 'leave' }

export interface NativeBridge {
  /**
   * Desktop: absolute path to the user home directory.
   * Browser / unsupported: null (settings fall back to localStorage).
   */
  getHomeDir?(): Promise<string | null>
  pickProjectFile(): Promise<string | null>
  /** Open a folder picker (desktop). Used for unpacked extension development. */
  pickDirectory(): Promise<string | null>
  pickTool4dFile(): Promise<string | null>
  validateTool4dPath(path: string): Promise<boolean>
  /**
   * Desktop: listen for OS file/folder drops (absolute paths + cursor position in CSS px).
   * HTML5 drag events are suppressed while Tauri handles native drops.
   */
  subscribeNativeFileDrop?(handler: (event: NativeFileDropEvent) => void): () => void
  readTextFile(path: string): Promise<string>
  /** Raw file bytes for binary / hex preview. Optional when unsupported. */
  readFileBytes?(
    path: string,
    options?: { maxBytes?: number }
  ): Promise<{ bytes: Uint8Array; totalSize: number }>
  writeTextFile(path: string, content: string): Promise<void>
  /** Write raw bytes (extension binary extract). Optional when unsupported. */
  writeFileBytes?(path: string, data: Uint8Array): Promise<void>
  /** Local file → WebView URL (`convertFileSrc`). Null when not supported. */
  getFileUrl(path: string): Promise<string | null>
  /** Open http(s)/mailto URL in the system default browser. */
  openExternalUrl(url: string): Promise<void>
  /** Reveal a local path in the OS file manager (Finder / Explorer / Files). */
  revealInFileManager(path: string): Promise<void>
  exists(path: string): Promise<boolean>
  listDir(path: string): Promise<Array<{ name: string; kind: 'file' | 'directory' }>>
  mkdir(path: string, options?: { recursive?: boolean }): Promise<void>
  remove(path: string, options?: { recursive?: boolean }): Promise<void>
  rename(from: string, to: string): Promise<void>
  copy(from: string, to: string): Promise<void>
  watch(path: string, callback: (event: FileChangeEvent) => void): () => void
  /**
   * Read an unpacked extension folder from disk (manifest + dist/extension.js).
   * Does not run the pack CLI — rebuild with `4dext build` when sources change.
   */
  prepareUnpackedExtension(folderPath: string): Promise<string>
  discoverTool4d(): Promise<{ path: string | null; version?: string }>
  lspStart(options: LspStartOptions): Promise<LspSession>
  lspStop(sessionId: string): Promise<void>
  lspListSessions(): Promise<LspSessionInfo[]>
  lspStopAll(): Promise<void>
  lspSend(sessionId: string, message: string): Promise<void>
  lspSubscribe(sessionId: string, handler: (message: string) => void): () => void
  dapStart(config: DebugLaunchConfig): Promise<DebugAdapterSession>
  dapStop(sessionId: string): Promise<void>
  dapSend(sessionId: string, message: string): Promise<void>
  dapSubscribe(sessionId: string, handler: (message: string) => void): () => void
  runProcess(options: {
    program: string
    args: string[]
    cwd: string
    timeoutMs?: number
    /** Absolute extension install root — required for non-git absolute programs. */
    allowedRoot?: string
  }): Promise<{ stdout: string; stderr: string; exitCode: number }>
  /** Desktop: spawn a long-running allowlisted process. */
  spawnProcess?(options: {
    program: string
    args?: string[]
    cwd: string
    allowedRoot?: string
    env?: Record<string, string>
  }): Promise<{ sessionId: string }>
  killProcess?(sessionId: string): Promise<void>
  killAllProcesses?(): Promise<void>
  subscribeProcessExit?(
    handler: (event: { sessionId: string; exitCode: number }) => void
  ): () => void
  /** Desktop: spawn an interactive PTY shell. */
  ptySpawn?(options: {
    cwd: string
    shell?: string
    args?: string[]
    cols?: number
    rows?: number
  }): Promise<{ sessionId: string; pid?: number | null; title: string; shell?: string }>
  ptyWrite?(sessionId: string, data: string): Promise<void>
  ptyResize?(sessionId: string, cols: number, rows: number): Promise<void>
  ptyKill?(sessionId: string): Promise<void>
  ptyKillAll?(): Promise<void>
  ptyList?(): Promise<
    Array<{ sessionId: string; pid?: number | null; title: string; cwd: string; shell: string }>
  >
  ptySubscribeData?(sessionId: string, handler: (data: string) => void): () => void
  ptySubscribeExit?(sessionId: string, handler: (exitCode: number) => void): () => void
}

export interface IdeHostOptions {
  bridge: NativeBridge
}

export interface IdeHostState {
  lspDiagnostics: Map<string, LspDiagnostic[]>
}
