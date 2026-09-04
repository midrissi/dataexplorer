import type {
  EditorDocument,
  ExtensionContext,
  LspLanguageProvider,
  LspProjectActivationContext,
} from '@4d/ide-extension-api'
import {
  configurationStore,
  createLoggingLspTransport,
  createLspDiagnosticsHandler,
  diagnosticRegistry,
  LSP_DIAGNOSTICS_OWNER,
  logLspEvent,
  useWorkbenchStore,
} from '@4d/ide-host'
import { LspClient, Tool4dManager } from '@4d/ide-protocol'
import { FolderOpen } from 'lucide-react'
import { createElement } from 'react'
import { patchLspStatus } from './lsp-status-store'

const PROVIDER_ID = '4d.tool4d'
const LANGUAGE_ID = '4d'
const HEALTH_PROBE_TIMEOUT_MS = 8_000
const MAX_RECOVERY_ATTEMPTS = 2

function normalizeProjectPath(path: string): string {
  return path.replace(/\\/g, '/')
}

function isSessionError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error)
  return (
    /timed out/i.test(message) ||
    /EPIPE|ECONNRESET|ECONNREFUSED|broken pipe/i.test(message) ||
    /not connected|session not found|unavailable/i.test(message) ||
    /Impossible to import/i.test(message)
  )
}

export function create4dLspProvider(ctx: ExtensionContext) {
  let client: LspClient | null = null
  let sessionId: string | null = null
  let connectedProjectPath: string | null = null
  let semanticRefresh: (() => void) | null = null
  let activateTask: Promise<void> | null = null
  let activateTaskPath: string | null = null
  let lastActivation: LspProjectActivationContext | null = null
  let sessionHealthy = false
  let recoveryAttempts = 0
  let recoveryTask: Promise<void> | null = null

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

  async function tearDownSession(): Promise<void> {
    const id = sessionId
    client = null
    sessionId = null
    connectedProjectPath = null
    sessionHealthy = false
    diagnosticRegistry.clearOwner(LSP_DIAGNOSTICS_OWNER)
    if (id) await ctx.lsp.stop(id).catch(() => {})
    await ctx.lsp.stopAll().catch(() => {})
  }

  async function probeSessionHealth(
    lspClient: LspClient,
    document: EditorDocument | undefined
  ): Promise<void> {
    if (!document) return
    // A hung tool4d (e.g. modal error dialog) fails to answer within the probe window.
    await lspClient.hover(document.uri, 0, 0, HEALTH_PROBE_TIMEOUT_MS)
  }

  function installRequestRecovery(lspClient: LspClient): void {
    const wrap = <A extends unknown[], R>(
      method: string,
      original: (...args: A) => Promise<R>
    ): ((...args: A) => Promise<R>) => {
      return async (...args: A) => {
        try {
          const result = await original(...args)
          recoveryAttempts = 0
          sessionHealthy = true
          return result
        } catch (error) {
          if (!isSessionError(error) || recoveryAttempts >= MAX_RECOVERY_ATTEMPTS) {
            throw error
          }
          const reason = error instanceof Error ? error.message : String(error)
          await recoverErroredSession(reason)
          const next = client
          if (!next) throw error
          const retry = (next as unknown as Record<string, (...a: A) => Promise<R>>)[method]
          if (!retry) throw error
          return retry.apply(next, args)
        }
      }
    }

    lspClient.hover = wrap('hover', lspClient.hover.bind(lspClient))
    lspClient.definition = wrap('definition', lspClient.definition.bind(lspClient))
    lspClient.signatureHelp = wrap('signatureHelp', lspClient.signatureHelp.bind(lspClient))
    lspClient.completion = wrap('completion', lspClient.completion.bind(lspClient))
    lspClient.semanticTokensFull = wrap(
      'semanticTokensFull',
      lspClient.semanticTokensFull.bind(lspClient)
    )
  }

  async function recoverErroredSession(reason: string): Promise<void> {
    if (recoveryTask) return recoveryTask
    const activation = lastActivation
    if (!activation) return

    recoveryAttempts += 1
    recoveryTask = (async () => {
      logLspEvent(`LSP session errored (${reason}); restarting tool4d (${recoveryAttempts})`)
      patchLspStatus({
        connection: 'recovering',
        detail: reason,
      })
      await tearDownSession()
      // Allow activateProject early-return to see disconnected state
      await doActivateProject(activation, { force: true, isRecovery: true })
    })().finally(() => {
      recoveryTask = null
    })

    return recoveryTask
  }

  async function doActivateProject(
    context: LspProjectActivationContext,
    options?: { force?: boolean; isRecovery?: boolean; manual?: boolean }
  ): Promise<void> {
    lastActivation = context
    const { project, openDocuments, activeDocument } = context
    const projectFilePath = project.projectFilePath
    const autoStart = configurationStore.get<boolean>('4d.lsp.autoStartLsp') ?? true
    if (!autoStart && !options?.manual) {
      logLspEvent(`LSP auto-start disabled for ${projectFilePath}`)
      patchLspStatus({
        connection: 'disabled',
        detail: 'Auto-start is off',
        sessionId: null,
        port: null,
      })
      return
    }

    try {
      patchLspStatus({
        connection: options?.isRecovery ? 'recovering' : 'connecting',
        detail: null,
      })
      const configuredTool4d = configurationStore.get<string>('4d.lsp.tool4dPath')?.trim()
      logLspEvent(`Starting LSP for ${projectFilePath} tool4d=${configuredTool4d ?? 'auto'}`)
      // Do not call channel.show() here — that forced the bottom panel open on every
      // project open/refresh and overwrote the restored panel visibility/tab.
      const switchingProject =
        connectedProjectPath !== null &&
        normalizeProjectPath(connectedProjectPath) !== normalizeProjectPath(projectFilePath)

      if ((switchingProject || options?.force) && (sessionId || options?.force)) {
        logLspEvent(
          options?.force
            ? 'Force-restarting tool4d session'
            : `Stopping previous session ${sessionId?.slice(0, 8) ?? ''}`
        )
        await tearDownSession()
      }

      const startSession = () =>
        ctx.lsp.start({
          projectFilePath,
          tool4dPath: configuredTool4d || undefined,
        })

      let session = await startSession()
      if (!session.port || session.port <= 0) {
        throw new Error('LSP session returned an invalid port (desktop shell required)')
      }
      logLspEvent(
        `tool4d connected session=${session.sessionId.slice(0, 8)} port=${session.port}${session.reused ? ' (reused)' : ''}`
      )
      sessionId = session.sessionId
      connectedProjectPath = projectFilePath
      patchLspStatus({
        sessionId: session.sessionId,
        port: session.port,
      })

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
        const reason = firstError instanceof Error ? firstError.message : String(firstError)
        logLspEvent(`tool4d session unusable (${reason}); closing and respawning`)
        await tearDownSession()
        session = await startSession()
        sessionId = session.sessionId
        connectedProjectPath = projectFilePath
        logLspEvent(
          `tool4d respawned session=${session.sessionId.slice(0, 8)} port=${session.port}`
        )
        lspClient = await connectClient(session)
      }

      installRequestRecovery(lspClient)

      const probeDoc =
        activeDocument?.languageId === LANGUAGE_ID
          ? activeDocument
          : openDocuments.find((doc) => doc.languageId === LANGUAGE_ID)

      try {
        await probeSessionHealth(lspClient, probeDoc)
        sessionHealthy = true
      } catch (probeError) {
        const reason = probeError instanceof Error ? probeError.message : String(probeError)
        if (options?.isRecovery || recoveryAttempts >= MAX_RECOVERY_ATTEMPTS) {
          throw probeError
        }
        logLspEvent(`LSP health probe failed (${reason}); closing and respawning`)
        await tearDownSession()
        recoveryAttempts += 1
        await doActivateProject(context, { force: true, isRecovery: true })
        return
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
      patchLspStatus({
        connection: 'connected',
        detail: null,
        sessionId,
        port: session.port,
      })
      useWorkbenchStore.getState().dismissToast('4d.lsp.tool4d-missing')
      if (!options?.isRecovery) recoveryAttempts = 0
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message || error.name || 'Unknown LSP error'
          : String(error) || 'Unknown LSP error'
      logLspEvent(`LSP failed: ${message}`)
      await tearDownSession()
      const tool4dMissing = /tool4d not found/i.test(message)
      const displayMessage = tool4dMissing ? ctx.i18n.t('errors.tool4dNotFound') : message
      if (tool4dMissing) {
        ctx.window.showErrorMessage(ctx.i18n.t('toast.withoutLsp', { message: displayMessage }), {
          id: '4d.lsp.tool4d-missing',
          duration: 0,
          action: {
            label: ctx.i18n.t('toast.chooseTool4d'),
            icon: createElement(FolderOpen, { className: 'size-3', 'aria-hidden': true }),
            onClick: () => {
              void ctx.commands.executeCommand('4d.lsp.pickTool4dPath')
            },
          },
        })
      } else {
        ctx.window.showErrorMessage(ctx.i18n.t('toast.withoutLsp', { message: displayMessage }), {
          id: '4d.lsp.start-failed',
        })
      }
      patchLspStatus({
        connection: 'unavailable',
        detail: displayMessage,
        sessionId: null,
        port: null,
      })
    }
  }

  async function startSession(): Promise<void> {
    const project = ctx.workspace.getProject()
    if (!project) {
      ctx.window.showErrorMessage('Open a 4D project before starting tool4d.')
      return
    }

    const context: LspProjectActivationContext = {
      project,
      openDocuments: lastActivation?.openDocuments ?? [],
      activeDocument: lastActivation?.activeDocument,
    }

    if (activateTask) {
      await activateTask.catch(() => {})
    }

    const projectFilePath = project.projectFilePath
    activateTaskPath = projectFilePath
    activateTask = doActivateProject(context, { force: true, manual: true }).finally(() => {
      if (activateTaskPath === projectFilePath) {
        activateTask = null
        activateTaskPath = null
      }
    })
    return activateTask
  }

  const provider: LspLanguageProvider = {
    id: PROVIDER_ID,
    languageIds: [LANGUAGE_ID],

    isConnected() {
      return client !== null && sessionHealthy
    },

    async activateProject(context) {
      const projectFilePath = context.project.projectFilePath
      if (
        client &&
        sessionHealthy &&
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
      await tearDownSession()
      patchLspStatus({
        connection: 'idle',
        detail: null,
        sessionId: null,
        port: null,
      })
      lastActivation = null
      recoveryAttempts = 0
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
      if (languageId !== LANGUAGE_ID) return null
      return sessionHealthy ? client : null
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
        case 'textDocument/documentSymbol': {
          const payload = params as { textDocument?: { uri?: string } }
          const path = payload.textDocument?.uri
          if (!path) return null
          const normalized = path.startsWith('file://') ? path.slice('file://'.length) : path
          return client.documentSymbols({ scheme: 'file', path: normalized })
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

  return {
    provider,
    startSession,
  }
}
