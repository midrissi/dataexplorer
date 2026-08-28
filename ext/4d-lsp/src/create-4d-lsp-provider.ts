import type {
  Disposable,
  ExtensionContext,
  LspLanguageProvider,
  LspProjectActivationContext,
} from '@4d/ide-extension-api'
import {
  configurationStore,
  createLoggingLspTransport,
  createLspDiagnosticsHandler,
  getLspOutputChannel,
  logLspEvent,
} from '@4d/ide-host'
import { LspClient, Tool4dManager } from '@4d/ide-protocol'

const PROVIDER_ID = '4d.tool4d'
const LANGUAGE_ID = '4d'
const STATUS_ITEM_ID = 'right.4d.lsp'

function normalizeProjectPath(path: string): string {
  return path.replace(/\\/g, '/')
}

export function create4dLspProvider(ctx: ExtensionContext): LspLanguageProvider {
  let client: LspClient | null = null
  let sessionId: string | null = null
  let connectedProjectPath: string | null = null
  let semanticRefresh: (() => void) | null = null
  let statusDisposable: Disposable | null = null
  let activateTask: Promise<void> | null = null
  let activateTaskPath: string | null = null

  const tool4d = new Tool4dManager({
    discover: () => Promise.resolve({ path: null }),
    spawn: (options) => ctx.lsp.start(options),
    stop: (id) => ctx.lsp.stop(id),
    send: (id, message) => ctx.lsp.send(id, message),
    onMessage: (id, handler) => {
      const disposable = ctx.lsp.subscribe(id, handler)
      return () => disposable.dispose()
    },
  })

  async function doActivateProject({
    project,
    openDocuments,
    activeDocument,
  }: LspProjectActivationContext): Promise<void> {
    const projectFilePath = project.projectFilePath
    const autoStart = configurationStore.get<boolean>('4d.preferences.autoStartLsp') ?? true
    if (!autoStart) {
      logLspEvent(`LSP auto-start disabled for ${projectFilePath}`)
      statusDisposable?.dispose()
      statusDisposable = ctx.window.setStatusBarItem(STATUS_ITEM_ID, 'LSP disabled')
      return
    }

    try {
      const configuredTool4d = configurationStore.get<string>('4d.preferences.tool4dPath')?.trim()
      logLspEvent(`Starting LSP for ${projectFilePath} tool4d=${configuredTool4d ?? 'auto'}`)
      getLspOutputChannel().show()

      const switchingProject =
        connectedProjectPath !== null &&
        normalizeProjectPath(connectedProjectPath) !== normalizeProjectPath(projectFilePath)

      if (switchingProject && sessionId) {
        logLspEvent(`Stopping previous session ${sessionId.slice(0, 8)}`)
        await ctx.lsp.stop(sessionId)
        sessionId = null
        client = null
        connectedProjectPath = null
      }

      const session = await ctx.lsp.start({
        projectFilePath,
        tool4dPath: configuredTool4d || undefined,
      })
      logLspEvent(
        `tool4d connected session=${session.sessionId.slice(0, 8)} port=${session.port}${session.reused ? ' (reused)' : ''}`
      )
      sessionId = session.sessionId
      connectedProjectPath = projectFilePath

      const connectClient = async (activeSession: typeof session) => {
        const projectRootUri = `file://${project.projectDir}`
        const baseTransport = tool4d.createTransport(activeSession.sessionId)
        const lspClient = new LspClient({
          transport: createLoggingLspTransport(activeSession.sessionId, baseTransport),
          rootUri: projectRootUri,
          onDiagnostics: createLspDiagnosticsHandler(),
        })
        if (activeSession.reused) {
          await lspClient.attach()
        } else {
          await lspClient.initialize({ projectFilePath })
        }
        return lspClient
      }

      let lspClient: LspClient
      try {
        lspClient = await connectClient(session)
      } catch (firstError) {
        if (!session.reused) throw firstError
        logLspEvent('Stale tool4d session after reload, respawning')
        await ctx.lsp.stop(session.sessionId)
        const freshSession = await ctx.lsp.start({
          projectFilePath,
          tool4dPath: configuredTool4d || undefined,
        })
        sessionId = freshSession.sessionId
        logLspEvent(
          `tool4d respawned session=${freshSession.sessionId.slice(0, 8)} port=${freshSession.port}`
        )
        lspClient = await connectClient(freshSession)
      }

      client = lspClient
      logLspEvent(`LSP attached session=${sessionId.slice(0, 8)}`)
      semanticRefresh?.()

      for (const doc of openDocuments) {
        if (doc.languageId !== LANGUAGE_ID) continue
        await lspClient.didOpen(doc.uri, doc.languageId, doc.content, doc.version)
      }
      if (activeDocument?.languageId === LANGUAGE_ID) {
        await lspClient.notifyActiveEditor(activeDocument.uri)
      }
      statusDisposable?.dispose()
      statusDisposable = ctx.window.setStatusBarItem(STATUS_ITEM_ID, 'LSP connected')
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message || error.name || 'Unknown LSP error'
          : String(error) || 'Unknown LSP error'
      logLspEvent(`LSP failed: ${message}`)
      if (sessionId) {
        await ctx.lsp.stop(sessionId).catch(() => {})
      }
      ctx.window.showErrorMessage(`Project opened without LSP: ${message}`)
      statusDisposable?.dispose()
      statusDisposable = ctx.window.setStatusBarItem(STATUS_ITEM_ID, 'LSP unavailable')
      client = null
      sessionId = null
      connectedProjectPath = null
    }
  }

  return {
    id: PROVIDER_ID,
    languageIds: [LANGUAGE_ID],

    isConnected() {
      return client !== null
    },

    async activateProject(context) {
      const projectFilePath = context.project.projectFilePath
      if (
        client &&
        connectedProjectPath !== null &&
        normalizeProjectPath(connectedProjectPath) === normalizeProjectPath(projectFilePath)
      ) {
        return
      }

      if (activateTask && activateTaskPath === projectFilePath) {
        return activateTask
      }

      activateTaskPath = projectFilePath
      activateTask = doActivateProject(context).finally(() => {
        if (activateTaskPath === projectFilePath) {
          activateTask = null
          activateTaskPath = null
        }
      })
      return activateTask
    },

    async deactivateProject() {
      if (sessionId) {
        await ctx.lsp.stop(sessionId)
      }
      sessionId = null
      client = null
      connectedProjectPath = null
      statusDisposable?.dispose()
      statusDisposable = null
    },

    async onDocumentOpened(document) {
      if (!client || document.languageId !== LANGUAGE_ID) return
      await client.didOpen(document.uri, document.languageId, document.content, document.version)
      await client.notifyActiveEditor(document.uri)
      semanticRefresh?.()
    },

    async onDocumentChanged(document) {
      if (!client || document.languageId !== LANGUAGE_ID) return
      await client.didChange(document.uri, document.version, document.content)
    },

    async onActiveDocumentChanged(document) {
      if (!client || document.languageId !== LANGUAGE_ID) return
      await client.notifyActiveEditor(document.uri)
    },

    getClient(languageId) {
      return languageId === LANGUAGE_ID ? client : null
    },

    getDiagnostics(uri) {
      return client?.getDiagnostics(uri) ?? []
    },

    async sendRequest(method, params) {
      if (!client) return null
      switch (method) {
        case 'textDocument/formatting': {
          const payload = params as { textDocument?: { uri?: string } }
          const path = payload.textDocument?.uri
          if (!path) return null
          const normalized = path.startsWith('file://') ? path.slice('file://'.length) : path
          return client.format({ scheme: 'file', path: normalized })
        }
        default:
          return null
      }
    },

    setSemanticTokensRefresh(refresh) {
      semanticRefresh = refresh
      if (refresh && client) refresh()
    },
  }
}
