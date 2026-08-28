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

export function create4dLspProvider(ctx: ExtensionContext): LspLanguageProvider {
  let client: LspClient | null = null
  let sessionId: string | null = null
  let connectedProjectPath: string | null = null
  let semanticRefresh: (() => void) | null = null
  let statusDisposable: Disposable | null = null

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

  return {
    id: PROVIDER_ID,
    languageIds: [LANGUAGE_ID],

    isConnected() {
      return client !== null
    },

    async activateProject({ project, openDocuments, activeDocument }: LspProjectActivationContext) {
      if (client && connectedProjectPath === project.projectFilePath) return

      const projectFilePath = project.projectFilePath
      try {
        const configuredTool4d = configurationStore.get<string>('4d.preferences.tool4dPath')?.trim()
        logLspEvent(`Starting LSP for ${projectFilePath} tool4d=${configuredTool4d ?? 'auto'}`)
        getLspOutputChannel().show()

        if (sessionId) {
          logLspEvent(`Stopping previous session ${sessionId.slice(0, 8)}`)
          await ctx.lsp.stop(sessionId)
          sessionId = null
          client = null
        }

        const session = await ctx.lsp.start({
          projectFilePath,
          tool4dPath: configuredTool4d || undefined,
        })
        logLspEvent(
          `tool4d connected session=${session.sessionId.slice(0, 8)} port=${session.port}`
        )
        sessionId = session.sessionId
        connectedProjectPath = projectFilePath

        const projectRootUri = `file://${project.projectDir}`
        const baseTransport = tool4d.createTransport(session.sessionId)
        const lspClient = new LspClient({
          transport: createLoggingLspTransport(session.sessionId, baseTransport),
          rootUri: projectRootUri,
          onDiagnostics: createLspDiagnosticsHandler(),
        })
        await lspClient.initialize({ projectFilePath })
        client = lspClient
        logLspEvent(`LSP attached session=${session.sessionId.slice(0, 8)}`)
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
        const message = error instanceof Error ? error.message : String(error)
        logLspEvent(`LSP failed: ${message}`)
        ctx.window.showErrorMessage(`Project opened without LSP: ${message}`)
        statusDisposable?.dispose()
        statusDisposable = ctx.window.setStatusBarItem(STATUS_ITEM_ID, 'LSP unavailable')
        client = null
        sessionId = null
        connectedProjectPath = null
      }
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
