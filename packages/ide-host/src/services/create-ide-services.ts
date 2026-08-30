import type { FileChangeEvent, WorkspaceService } from '@4d/ide-extension-api'
import { toDisposable } from '@4d/ide-extension-api'
import { DocumentManager, ProjectManager } from '@4d/ide-project'
import { documentHistoryManager } from '../lib/document-history'
import { addRecentProject } from '../lib/ide-storage'
import type { WorkbenchStore } from '../workbench/workbench-store'
import { configurationStore } from './configuration-store'
import { listContributedExplorerFolders } from './explorer-folder-registry'
import { resolveConfiguredLanguageId } from './language-bindings'
import { buildProjectActivationContext, createLspRegistry, type LspRegistry } from './lsp-registry'
import type { NativeBridge } from './native-bridge'
import {
  loadProjectSession,
  persistCurrentProjectSession,
  restoreProjectSession,
} from './workbench-session-store'

const EXPLORER_EXCLUDE_GLOBS_KEY = '4d.explorer.excludeGlobs'

export interface IdeServices {
  projectManager: ProjectManager
  documentManager: DocumentManager
  workspace: WorkspaceService
  lspRegistry: LspRegistry
}

export function createIdeServices(bridge: NativeBridge, store: WorkbenchStore): IdeServices {
  const readFileBytes = bridge.readFileBytes
  const fsWithList = {
    readTextFile: (path: string) => bridge.readTextFile(path),
    writeTextFile: (path: string, content: string) => bridge.writeTextFile(path, content),
    exists: (path: string) => bridge.exists(path),
    listDir: (path: string) => bridge.listDir(path),
    mkdir: (path: string, options?: { recursive?: boolean }) => bridge.mkdir(path, options),
    remove: (path: string, options?: { recursive?: boolean }) => bridge.remove(path, options),
    rename: (from: string, to: string) => bridge.rename(from, to),
    copy: (from: string, to: string) => bridge.copy(from, to),
    watch: (path: string, callback: (event: FileChangeEvent) => void) =>
      toDisposable(bridge.watch(path, callback)),
    ...(readFileBytes
      ? {
          getFileSize: async (path: string) => {
            const { totalSize } = await readFileBytes(path, { maxBytes: 0 })
            return totalSize
          },
        }
      : {}),
  }

  const projectManager = new ProjectManager({
    fs: fsWithList,
    getExcludeGlobs: () => configurationStore.get(EXPLORER_EXCLUDE_GLOBS_KEY),
    getContributedExplorerFolders: () => listContributedExplorerFolders(store.getState().manifests),
  })
  const documentManager = new DocumentManager(fsWithList, {
    resolveLanguageId: resolveConfiguredLanguageId,
  })
  const lspRegistry = createLspRegistry()

  let openProjectTask: Promise<import('@4d/ide-extension-api').ProjectInfo> | null = null
  let openProjectTaskPath: string | null = null

  async function doOpenProject(projectFilePath: string) {
    const current = projectManager.getInfo()
    const sameProject = current?.projectFilePath === projectFilePath

    if (!sameProject) {
      store.getState().setRestoringSession(true, 'splash.opening')
      try {
        if (current) persistCurrentProjectSession(store, documentManager)

        await lspRegistry.notifyProjectClosed()
        documentManager.closeAll()
        documentHistoryManager.clearAll()

        const savedSession = loadProjectSession(projectFilePath)
        const info = await projectManager.openProject(projectFilePath)
        addRecentProject(info.projectFilePath, info.name)
        // Clear tabs while splash is up; restore fills them when a session exists.
        store.getState().setProject(info, { clearTabs: true })

        if (savedSession) {
          store.getState().setRestoringSession(true, 'splash.restoring')
          await restoreProjectSession(savedSession, {
            store,
            documentManager,
            bridge,
          })
        }

        window.dispatchEvent(new CustomEvent('ide-explorer-refresh'))
      } finally {
        store.getState().setRestoringSession(false)
      }
    } else if (lspRegistry.isConnected('4d') && current) {
      return current
    }

    const info = projectManager.getInfo()
    if (!info) {
      throw new Error(`Failed to open project: ${projectFilePath}`)
    }
    await lspRegistry
      .notifyProjectOpened(
        buildProjectActivationContext(
          info,
          documentManager.listOpen(),
          documentManager.getActive() ?? undefined
        )
      )
      .catch((error) => {
        // Never block project open on LSP activation (e.g. hung transport).
        console.warn('[ide] LSP project activation failed:', error)
      })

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
      const current = projectManager.getInfo()
      if (!current) return
      persistCurrentProjectSession(store, documentManager)
      await lspRegistry.notifyProjectClosed()
      documentManager.closeAll()
      documentHistoryManager.clearAll()
      projectManager.closeProject()
      store.getState().setProject(null)
      window.dispatchEvent(new CustomEvent('ide-explorer-refresh'))
    },
  }

  return { projectManager, documentManager, workspace, lspRegistry }
}
