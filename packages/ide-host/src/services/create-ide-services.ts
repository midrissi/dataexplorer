import type { FileChangeEvent, WorkspaceService } from '@4d/ide-extension-api'
import { toDisposable } from '@4d/ide-extension-api'
import { DocumentManager, ProjectManager } from '@4d/ide-project'
import { LspClient, Tool4dManager } from '@4d/ide-protocol'
import type { WorkbenchStore } from '../workbench/workbench-store'
import type { NativeBridge } from './native-bridge'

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
      const info = await projectManager.openProject(projectFilePath)
      store.getState().setProject(info)
      window.dispatchEvent(new CustomEvent('ide-explorer-refresh'))

      try {
        const session = await tool4d.spawn({ projectFilePath })
        lspSessionId = session.sessionId
        const lspClient = new LspClient({
          transport: tool4d.createTransport(session.sessionId),
          rootUri: `file://${info.rootPath}`,
        })
        await lspClient.initialize({ projectFilePath })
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
      if (lspSessionId) {
        await tool4d.stop(lspSessionId)
        lspSessionId = null
      }
      projectManager.closeProject()
      store.getState().setProject(null)
      store.getState().removeStatusItem('right.4d.lsp')
    },
  }

  return { projectManager, documentManager, workspace }
}
