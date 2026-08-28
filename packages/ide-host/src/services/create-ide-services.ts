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
import { createLspDiagnosticsHandler, lspService } from './lsp-service'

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

  const workspace: WorkspaceService = {
    onDidOpenProject: (listener) => store.getState().subscribeProjectOpen(listener),
    onDidCloseProject: (listener) => store.getState().subscribeProjectClose(listener),
    getProject: () => projectManager.getInfo(),
    openProject: async (projectFilePath) => {
      const current = projectManager.getInfo()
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

      try {
        const configuredTool4d = configurationStore.get<string>('4d.preferences.tool4dPath')?.trim()
        const session = await tool4d.spawn({
          projectFilePath,
          tool4dPath: configuredTool4d || undefined,
        })
        lspSessionId = session.sessionId
        const projectRootUri = `file://${info.projectDir}`
        const lspClient = new LspClient({
          transport: tool4d.createTransport(session.sessionId),
          rootUri: projectRootUri,
          onDiagnostics: createLspDiagnosticsHandler(),
        })
        await lspClient.initialize({ projectFilePath })
        lspService.attach(lspClient)
        await lspService.syncOpenDocuments(documentManager.listOpen())
        const active = documentManager.getActive()
        if (active?.languageId === '4d') {
          await lspService.notifyActiveEditor(active.uri)
        }
        store.getState().setStatusItem('right.4d.lsp', 'LSP connected')
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        store.getState().setToast({
          type: 'error',
          message: `Project opened without LSP: ${message}`,
        })
        store.getState().setStatusItem('right.4d.lsp', 'LSP unavailable')
      }

      return info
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
