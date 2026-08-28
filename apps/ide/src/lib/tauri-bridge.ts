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
import { createSessionMessageHub } from './session-message-hub'

const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window

const lspMessageHub = createSessionMessageHub('lsp-message')
const dapMessageHub = createSessionMessageHub('dap-message')

let lspStartChain: Promise<unknown> = Promise.resolve()
let activeLspSession: { sessionId: string; projectFilePath: string; port: number } | null = null

function normalizeProjectPath(path: string): string {
  return path.replace(/\\/g, '/')
}

if (isTauri) {
  void lspMessageHub.whenReady()
  void dapMessageHub.whenReady()

  window.addEventListener('beforeunload', () => {
    if (shouldPreserveLspOnUnload()) return
    activeLspSession = null
    void invoke<void>('lsp_stop_all').catch(() => {})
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

export function createTauriBridge(): NativeBridge & {
  aiChat: (messages: unknown[]) => Promise<string>
} {
  if (!isTauri) {
    return createWebFallbackBridge()
  }

  return {
    pickProjectFile: () => invoke<string | null>('pick_project_file'),
    pickTool4dFile: () => invoke<string | null>('pick_tool4d_file'),
    validateTool4dPath: (path) => invoke<boolean>('validate_tool4d_path', { path }),
    readTextFile: (path) => invoke<string>('read_text_file', { path }),
    writeTextFile: (path, content) => invoke<void>('write_text_file', { path, content }),
    exists: (path) => invoke<boolean>('path_exists', { path }),
    listDir: (path) =>
      invoke<Array<{ name: string; kind: 'file' | 'directory' }>>('list_dir', { path }),
    watch: (path, callback) => {
      let cancelled = false
      void invoke<number>('watch_path', { path }).then((_watchId) => {
        void (async () => {
          const { listen } = await import('@tauri-apps/api/event')
          const unlisten = await listen<FileChangeEvent>('ide-fs-change', (event) => {
            if (cancelled) return
            if (event.payload.path.startsWith(path)) callback(event.payload)
          })
          if (cancelled) unlisten()
        })()
      })
      return () => {
        cancelled = true
      }
    },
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
    aiChat: (messages) => invoke<string>('ai_chat', { messages }),
  }
}

function createWebFallbackBridge(): NativeBridge & {
  aiChat: (messages: unknown[]) => Promise<string>
} {
  const memory = new Map<string, string>()

  return {
    pickProjectFile: async () => null,
    pickTool4dFile: async () => null,
    validateTool4dPath: async (path) => path.trim().length === 0,
    readTextFile: async (path) => memory.get(path) ?? '',
    writeTextFile: async (path, content) => {
      memory.set(path, content)
    },
    exists: async (path) => memory.has(path),
    listDir: async () => [],
    watch: () => () => {},
    discoverTool4d: async () => ({ path: null }),
    lspStart: async () => ({ sessionId: 'mock', port: 0 }),
    lspStop: async () => {},
    lspListSessions: async () => [],
    lspStopAll: async () => {},
    lspSend: async () => {},
    lspSubscribe: () => () => {},
    dapStart: async () => ({ sessionId: 'mock-dap', port: 19815 }),
    dapStop: async () => {},
    dapSend: async () => {},
    dapSubscribe: () => () => {},
    aiChat: async (messages) => {
      const last = (messages as Array<{ content?: string }>).at(-1)?.content ?? ''
      return `Web stub: ${last.slice(0, 80)}`
    },
  }
}
