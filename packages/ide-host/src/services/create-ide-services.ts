import type { FileChangeEvent, WorkspaceService } from '@4d/ide-extension-api'
import { toDisposable } from '@4d/ide-extension-api'
import { DocumentManager, ProjectManager } from '@4d/ide-project'
import { LspClient, Tool4dManager } from '@4d/ide-protocol'
import { addRecentProject } from '../lib/ide-storage'
import { configurationStore } from './configuration-store'
import type { WorkbenchStore } from '../workbench/workbench-store'
import type { NativeBridge } from './native-bridge'
import {
  loadProjectSession,
  persistCurrentProjectSession,
  restoreProjectSession,
} from './workbench-session-store'
import { createLspDiagnosticsHandler, getGlobalLspClient, lspService } from './lsp-service'
import { createLoggingLspTransport, logLspEvent } from './lsp-output-log'
import { getLspOutputChannel } from './output-channel-service'

export interface IdeServices {
  projectManager: ProjectManager
  documentManager: DocumentManager
  workspace: WorkspaceService
}

export function createIdeServices(bridge: NativeBridge, store: WorkbenchStore): IdeServices {
  const fsWithList = {
    readTextFile: (path: string) => bridge.readTextFile(path),
    writeTextFile: (path: string, content: string) => bridge.writeTextFile(path, content),
    exists: (path: string) => bridge.exists(path),
    listDir: (path: string) => bridge.listDir(path),
    watch: (path: string, callback: (event: FileChangeEvent) => void) =>
      toDisposable(bridge.watch(path, callback)),
  }

  const projectManager = new ProjectManager({ fs: fsWithList })
  const documentManager = new DocumentManager(fsWithList)
  const tool4d = new Tool4dManager({
    discover: () => bridge.discoverTool4d(),
    spawn: (options) => bridge.lspStart(options),
    stop: (sessionId) => bridge.lspStop(sessionId),
    send: (sessionId, message) => bridge.lspSend(sessionId, message),
    onMessage: (sessionId, handler) => bridge.lspSubscribe(sessionId, handler),
  })

  let lspSessionId: string | null = null
  let openProjectTask: Promise<import('@4d/ide-extension-api').ProjectInfo> | null = null
  let openProjectTaskPath: string | null = null

  async function doOpenProject(projectFilePath: string) {
      const current = projectManager.getInfo()
      const sameProject = current?.projectFilePath === projectFilePath

      if (!sameProject) {
        if (current) persistCurrentProjectSession(store)

        if (lspSessionId) {
          await tool4d.stop(lspSessionId)
          lspSessionId = null
          lspService.detach()
        }

        const savedSession = loadProjectSession(projectFilePath)
        const info = await projectManager.openProject(projectFilePath)
        addRecentProject(info.projectFilePath, info.name)
        store.getState().setProject(info, { clearTabs: !savedSession })

        if (savedSession) {
          await restoreProjectSession(savedSession, {
            store,
            documentManager,
            bridge,
          })
        }

        window.dispatchEvent(new CustomEvent('ide-explorer-refresh'))
      } else if (getGlobalLspClient()) {
        return current!
      }

      const info = projectManager.getInfo()!
      try {
        const configuredTool4d = configurationStore.get<string>('4d.preferences.tool4dPath')?.trim()
        logLspEvent(
          `Starting LSP for ${projectFilePath}${sameProject ? ' (reconnect)' : ''} tool4d=${configuredTool4d ?? 'auto'}`,
        )
        getLspOutputChannel().show()
        if (lspSessionId) {
          logLspEvent(`Stopping previous session ${lspSessionId.slice(0, 8)}`)
          await tool4d.stop(lspSessionId)
          lspSessionId = null
          lspService.detach()
        }
        const session = await tool4d.spawn({
          projectFilePath,
          tool4dPath: configuredTool4d || undefined,
        })
        logLspEvent(`tool4d connected session=${session.sessionId.slice(0, 8)} port=${session.port}`)
        lspSessionId = session.sessionId
        const projectRootUri = `file://${info.projectDir}`
        const baseTransport = tool4d.createTransport(session.sessionId)
        const lspClient = new LspClient({
          transport: createLoggingLspTransport(session.sessionId, baseTransport),
          rootUri: projectRootUri,
          onDiagnostics: createLspDiagnosticsHandler(),
        })
        await lspClient.initialize({ projectFilePath })
        lspService.attach(lspClient)
        logLspEvent(`LSP attached session=${session.sessionId.slice(0, 8)}`)
        await lspService.syncOpenDocuments(documentManager.listOpen())
        const active = documentManager.getActive()
        if (active?.languageId === '4d') {
          await lspService.notifyActiveEditor(active.uri)
        }
        store.getState().setStatusItem('right.4d.lsp', 'LSP connected')
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        logLspEvent(`LSP failed: ${message}`)
        store.getState().setToast({
          type: 'error',
          message: `Project opened without LSP: ${message}`,
        })
        store.getState().setStatusItem('right.4d.lsp', 'LSP unavailable')
      }

      return info
  }

  const workspace: WorkspaceService = {
    onDidOpenProject: (listener) => store.getState().subscribeProjectOpen(listener),
    onDidCloseProject: (listener) => store.getState().subscribeProjectClose(listener),
    getProject: () => projectManager.getInfo(),
    openProject: async (projectFilePath) => {
      if (openProjectTask && openProjectTaskPath === projectFilePath) {
        return openProjectTask
      }
      openProjectTaskPath = projectFilePath
      openProjectTask = doOpenProject(projectFilePath).finally(() => {
        if (openProjectTaskPath === projectFilePath) {
          openProjectTask = null
          openProjectTaskPath = null
        }
      })
      return openProjectTask
    },
    closeProject: async () => {
      persistCurrentProjectSession(store)
      if (lspSessionId) {
        await tool4d.stop(lspSessionId)
        lspSessionId = null
        lspService.detach()
      }
      projectManager.closeProject()
      store.getState().setProject(null)
      store.getState().removeStatusItem('right.4d.lsp')
    },
  }

  return { projectManager, documentManager, workspace }
}
