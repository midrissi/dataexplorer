import type {
  DebugLaunchConfig,
  FileChangeEvent,
  LspSessionInfo,
  LspStartOptions,
} from '@4d/ide-extension-api'
import type { NativeBridge } from '@4d/ide-host'
import {
  clearPreserveLspOnReload,
  logLspRawIncoming,
  logLspRawOutgoing,
  shouldPreserveLspOnUnload,
} from '@4d/ide-host'
import { createFsAdapter, type FsAdapter } from './fs'
import { createSessionMessageHub } from './session-message-hub'

const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window

const lspMessageHub = createSessionMessageHub('lsp-message')
const dapMessageHub = createSessionMessageHub('dap-message')
const ptyDataHub = createSessionMessageHub<string>('pty-data', (payload) =>
  String(payload.data ?? '')
)
const ptyExitHub = createSessionMessageHub<number>('pty-exit', (payload) =>
  Number(payload.exitCode ?? -1)
)
const processExitListeners = new Set<(event: { sessionId: string; exitCode: number }) => void>()
let processExitUnlisten: (() => void) | undefined

async function ensureProcessExitListener() {
  if (processExitUnlisten || !isTauri) return
  const { listen } = await import('@tauri-apps/api/event')
  processExitUnlisten = await listen<{ sessionId?: string; exitCode?: number }>(
    'process-exit',
    (event) => {
      const sessionId = String(event.payload?.sessionId ?? '')
      const exitCode = Number(event.payload?.exitCode ?? -1)
      for (const listener of processExitListeners) listener({ sessionId, exitCode })
    }
  )
}

let lspStartChain: Promise<unknown> = Promise.resolve()
let activeLspSession: { sessionId: string; projectFilePath: string; port: number } | null = null

function normalizeProjectPath(path: string): string {
  return path.replace(/\\/g, '/')
}

if (isTauri) {
  void lspMessageHub.whenReady()
  void dapMessageHub.whenReady()
  void ptyDataHub.whenReady()
  void ptyExitHub.whenReady()

  window.addEventListener('beforeunload', () => {
    if (shouldPreserveLspOnUnload()) return
    activeLspSession = null
    void invoke<void>('lsp_stop_all').catch(() => {})
    void invoke<void>('pty_kill_all').catch(() => {})
    void invoke<void>('kill_all_processes').catch(() => {})
  })

  if (shouldPreserveLspOnUnload()) {
    clearPreserveLspOnReload()
  }
}

async function invoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  if (!isTauri) {
    throw new Error(`Tauri command ${cmd} requires desktop shell`)
  }
  const { invoke: tauriInvoke } = await import('@tauri-apps/api/core')
  return tauriInvoke<T>(cmd, args)
}

export function createTauriBridge(): NativeBridge {
  const fs = createFsAdapter()
  if (!isTauri) {
    return createWebFallbackBridge(fs)
  }

  return {
    getHomeDir: () => invoke<string | null>('get_home_dir'),
    pickProjectFile: () => fs.pickProjectFile(),
    pickDirectory: () => invoke<string | null>('pick_directory'),
    pickTool4dFile: () => invoke<string | null>('pick_tool4d_file'),
    validateTool4dPath: (path) => invoke<boolean>('validate_tool4d_path', { path }),
    subscribeNativeFileDrop: (handler) => {
      let cancelled = false
      let unlisten: (() => void) | undefined
      void (async () => {
        try {
          const { getCurrentWebview } = await import('@tauri-apps/api/webview')
          const { getCurrentWindow } = await import('@tauri-apps/api/window')
          const webview = getCurrentWebview()
          const scaleFactor = await getCurrentWindow().scaleFactor()
          const toCss = (physical: { x: number; y: number }) => ({
            x: physical.x / scaleFactor,
            y: physical.y / scaleFactor,
          })
          unlisten = await webview.onDragDropEvent((event) => {
            if (cancelled) return
            const payload = event.payload
            if (payload.type === 'leave') {
              handler({ type: 'leave' })
              return
            }
            const { x, y } = toCss(payload.position)
            if (payload.type === 'enter') {
              handler({ type: 'enter', paths: payload.paths, x, y })
              return
            }
            if (payload.type === 'over') {
              handler({ type: 'over', x, y })
              return
            }
            handler({ type: 'drop', paths: payload.paths, x, y })
          })
        } catch {
          // Webview may not support native drag-drop.
        }
      })()
      return () => {
        cancelled = true
        unlisten?.()
      }
    },
    readTextFile: (path) => fs.readTextFile(path),
    ...(fs.readFileBytes
      ? {
          readFileBytes: (path: string, options?: { maxBytes?: number }) => {
            const readBytes = fs.readFileBytes
            if (!readBytes) return Promise.reject(new Error('readFileBytes unavailable'))
            return readBytes(path, options)
          },
        }
      : {}),
    writeTextFile: (path, content) => fs.writeTextFile(path, content),
    writeFileBytes: (path, data) =>
      invoke<void>('write_file_bytes', { path, data: Array.from(data) }),
    getFileUrl: async (path) => {
      const { convertFileSrc } = await import('@tauri-apps/api/core')
      return convertFileSrc(path)
    },
    openExternalUrl: async (url) => {
      const { openUrl } = await import('@tauri-apps/plugin-opener')
      await openUrl(url)
    },
    revealInFileManager: async (path) => {
      const { revealItemInDir } = await import('@tauri-apps/plugin-opener')
      await revealItemInDir(path)
    },
    exists: (path) => fs.exists(path),
    listDir: (path) => fs.listDir(path),
    mkdir: (path, options) => fs.mkdir(path, options),
    remove: (path, options) => fs.remove(path, options),
    rename: (from, to) => fs.rename(from, to),
    copy: (from, to) => fs.copy(from, to),
    watch: (path, callback) => {
      let cancelled = false
      let unlisten: (() => void) | undefined
      let watchId: number | undefined
      void (async () => {
        try {
          watchId = await invoke<number>('watch_path', { path })
          const { listen } = await import('@tauri-apps/api/event')
          unlisten = await listen<{ path: string; type: string }>('ide-fs-change', (event) => {
            if (cancelled) return
            const changed = event.payload.path.replace(/\\/g, '/')
            const root = path.replace(/\\/g, '/')
            if (changed === root || changed.startsWith(`${root}/`)) {
              callback({
                path: event.payload.path,
                type: event.payload.type as FileChangeEvent['type'],
              })
            }
          })
          if (cancelled) {
            unlisten()
            if (watchId != null) void invoke('unwatch_path', { watchId })
          }
        } catch (error) {
          console.warn('[ide] watch_path failed:', error)
        }
      })()
      return () => {
        cancelled = true
        unlisten?.()
        if (watchId != null) void invoke('unwatch_path', { watchId })
      }
    },
    prepareUnpackedExtension: (folderPath) =>
      invoke<string>('prepare_unpacked_extension', { path: folderPath }),
    discoverTool4d: () => invoke<{ path: string | null; version?: string }>('discover_tool4d'),
    lspStart: async (options: LspStartOptions) => {
      await lspMessageHub.whenReady()
      const projectFilePath = normalizeProjectPath(options.projectFilePath)

      if (
        activeLspSession &&
        normalizeProjectPath(activeLspSession.projectFilePath) === projectFilePath
      ) {
        return {
          sessionId: activeLspSession.sessionId,
          port: activeLspSession.port,
          reused: true,
        }
      }

      const run = async () => {
        if (
          activeLspSession &&
          normalizeProjectPath(activeLspSession.projectFilePath) !== projectFilePath
        ) {
          lspMessageHub.clear(activeLspSession.sessionId)
          await invoke<void>('lsp_stop', { sessionId: activeLspSession.sessionId })
          activeLspSession = null
        }

        const result = await invoke<{ sessionId: string; port: number; reused?: boolean }>(
          'lsp_start',
          {
            options: { projectFilePath: options.projectFilePath, tool4dPath: options.tool4dPath },
          }
        )
        activeLspSession = {
          sessionId: result.sessionId,
          projectFilePath,
          port: result.port,
        }
        logLspRawOutgoing(
          result.sessionId,
          result.reused
            ? `(reuse session port=${result.port})`
            : `(spawn session port=${result.port})`
        )
        return result
      }
      const chained = lspStartChain.then(run, run)
      lspStartChain = chained.then(
        () => undefined,
        () => undefined
      )
      return chained
    },
    lspStop: (sessionId) => {
      lspMessageHub.clear(sessionId)
      if (activeLspSession?.sessionId === sessionId) {
        activeLspSession = null
      }
      return invoke<void>('lsp_stop', { sessionId })
    },
    lspListSessions: () => invoke<LspSessionInfo[]>('lsp_list_sessions'),
    lspStopAll: async () => {
      activeLspSession = null
      return invoke<void>('lsp_stop_all')
    },
    lspSend: async (sessionId, message) => {
      await lspMessageHub.whenReady()
      logLspRawOutgoing(sessionId, message)
      return invoke<void>('lsp_send', { sessionId, message })
    },
    lspSubscribe: (sessionId, handler) => {
      void lspMessageHub.whenReady()
      return lspMessageHub.subscribe(sessionId, (message) => {
        logLspRawIncoming(sessionId, message)
        handler(message)
      })
    },
    dapStart: (config: DebugLaunchConfig) =>
      invoke<{ sessionId: string; port: number }>('dap_start', { config }),
    dapStop: (sessionId) => {
      dapMessageHub.clear(sessionId)
      return invoke<void>('dap_stop', { sessionId })
    },
    dapSend: (sessionId, message) => invoke<void>('dap_send', { sessionId, message }),
    dapSubscribe: (sessionId, handler) => dapMessageHub.subscribe(sessionId, handler),
    runProcess: (options) =>
      invoke<{ stdout: string; stderr: string; exitCode: number }>('run_process', {
        options: {
          program: options.program,
          args: options.args,
          cwd: options.cwd,
          timeoutMs: options.timeoutMs,
          allowedRoot: options.allowedRoot,
        },
      }),
    spawnProcess: (options) =>
      invoke<{ sessionId: string }>('spawn_process', {
        options: {
          program: options.program,
          args: options.args,
          cwd: options.cwd,
          allowedRoot: options.allowedRoot,
          env: options.env,
        },
      }),
    killProcess: (sessionId) => invoke<void>('kill_process', { sessionId }),
    killAllProcesses: () => invoke<void>('kill_all_processes'),
    subscribeProcessExit: (handler) => {
      void ensureProcessExitListener()
      processExitListeners.add(handler)
      return () => {
        processExitListeners.delete(handler)
      }
    },
    ptySpawn: (options) =>
      invoke<{ sessionId: string; pid?: number | null; title: string; shell: string }>(
        'pty_spawn',
        {
          options: {
            cwd: options.cwd,
            shell: options.shell,
            args: options.args,
            cols: options.cols,
            rows: options.rows,
          },
        }
      ),
    ptyWrite: (sessionId, data) => invoke<void>('pty_write', { sessionId, data }),
    ptyResize: (sessionId, cols, rows) => invoke<void>('pty_resize', { sessionId, cols, rows }),
    ptyKill: async (sessionId) => {
      ptyDataHub.clear(sessionId)
      ptyExitHub.clear(sessionId)
      return invoke<void>('pty_kill', { sessionId })
    },
    ptyKillAll: async () => invoke<void>('pty_kill_all'),
    ptyList: () =>
      invoke<
        Array<{ sessionId: string; pid?: number | null; title: string; cwd: string; shell: string }>
      >('pty_list'),
    ptySubscribeData: (sessionId, handler) => {
      void ptyDataHub.whenReady()
      return ptyDataHub.subscribe(sessionId, handler)
    },
    ptySubscribeExit: (sessionId, handler) => {
      void ptyExitHub.whenReady()
      return ptyExitHub.subscribe(sessionId, handler)
    },
  }
}

function createWebFallbackBridge(fs: FsAdapter): NativeBridge {
  return {
    getHomeDir: async () => null,
    pickProjectFile: () => fs.pickProjectFile(),
    pickDirectory: async () => null,
    pickTool4dFile: async () => null,
    validateTool4dPath: async (path) => path.trim().length === 0,
    subscribeNativeFileDrop: () => () => {},
    readTextFile: (path) => fs.readTextFile(path),
    ...(fs.readFileBytes
      ? {
          readFileBytes: (path: string, options?: { maxBytes?: number }) => {
            const readBytes = fs.readFileBytes
            if (!readBytes) return Promise.reject(new Error('readFileBytes unavailable'))
            return readBytes(path, options)
          },
        }
      : {}),
    writeTextFile: (path, content) => fs.writeTextFile(path, content),
    getFileUrl: async (path) => {
      if (!fs.readFileBytes) return null
      const { mimeTypeForPath } = await import('@4d/ide-project')
      try {
        const { bytes } = await fs.readFileBytes(path)
        if (bytes.byteLength === 0) return null
        const copy = new Uint8Array(bytes.byteLength)
        copy.set(bytes)
        const blob = new Blob([copy], { type: mimeTypeForPath(path) })
        return URL.createObjectURL(blob)
      } catch (error) {
        if (error instanceof Error && error.message === 'BINARY_NEEDS_REOPEN') {
          throw error
        }
        return null
      }
    },
    openExternalUrl: async (url) => {
      window.open(url, '_blank', 'noopener,noreferrer')
    },
    revealInFileManager: async () => {
      throw new Error('Reveal in file manager requires desktop 4D Code')
    },
    exists: (path) => fs.exists(path),
    listDir: (path) => fs.listDir(path),
    mkdir: (path, options) => fs.mkdir(path, options),
    remove: (path, options) => fs.remove(path, options),
    rename: (from, to) => fs.rename(from, to),
    copy: (from, to) => fs.copy(from, to),
    watch: () => () => {},
    prepareUnpackedExtension: async () => {
      throw new Error('Loading unpacked extensions requires desktop 4D Code')
    },
    discoverTool4d: async () => ({ path: null }),
    lspStart: async () => ({ sessionId: 'web-mock', port: 0 }),
    lspStop: async () => {},
    lspListSessions: async () => [],
    lspStopAll: async () => {},
    lspSend: async () => {},
    lspSubscribe: () => () => {},
    dapStart: async () => ({ sessionId: 'web-mock-dap', port: 19815 }),
    dapStop: async () => {},
    dapSend: async () => {},
    dapSubscribe: () => () => {},
    runProcess: async () => {
      throw new Error('Running processes requires desktop 4D Code')
    },
    spawnProcess: async () => {
      throw new Error('Spawning processes requires desktop 4D Code')
    },
    killProcess: async () => {},
    killAllProcesses: async () => {},
    subscribeProcessExit: () => () => {},
    ptySpawn: async () => {
      throw new Error('Terminal requires desktop 4D Code')
    },
    ptyWrite: async () => {
      throw new Error('Terminal requires desktop 4D Code')
    },
    ptyResize: async () => {},
    ptyKill: async () => {},
    ptyKillAll: async () => {},
    ptyList: async () => [],
    ptySubscribeData: () => () => {},
    ptySubscribeExit: () => () => {},
  }
}
