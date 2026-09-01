import type { FileChangeEvent, WorkspaceService } from '@4d/ide-extension-api'
import { toDisposable } from '@4d/ide-extension-api'
import { DocumentManager, ProjectManager } from '@4d/ide-project'
import { documentHistoryManager } from '../lib/document-history'
import { addRecentProject } from '../lib/ide-storage'
import { loadWorkbenchLayout } from '../lib/workbench-layout-storage'
import type { WorkbenchStore } from '../workbench/workbench-store'
import {
  isVirtualSettingsPath,
  VIRTUAL_PROJECT_SETTINGS_PATH,
  VIRTUAL_USER_SETTINGS_PATH,
} from './configuration-builtins'
import { createConfigurationPersistence } from './configuration-persistence'
import { configurationStore, stringifySettingsObject } from './configuration-store'
import { listContributedExplorerFolders } from './explorer-folder-registry'
import { fileValidationRegistry } from './file-validation-registry'
import { resolveConfiguredLanguageId } from './language-bindings'
import { buildProjectActivationContext, createLspRegistry, type LspRegistry } from './lsp-registry'
import type { NativeBridge } from './native-bridge'
import {
  collectSettingsJsonPaths,
  reloadOpenSettingsJsonDocuments,
} from './sync-settings-json-documents'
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

function applyLayoutFromConfiguration(store: WorkbenchStore): void {
  const layout = loadWorkbenchLayout()
  store.setState({
    sidebarWidth: layout.sidebarWidth,
    panelHeight: layout.panelHeight,
    settingsNavWidth: layout.settingsNavWidth,
    terminalSessionListWidth: layout.terminalSessionListWidth,
  })
}

export function createIdeServices(bridge: NativeBridge, store: WorkbenchStore): IdeServices {
  const persistence = createConfigurationPersistence(bridge)

  const readFileBytes = bridge.readFileBytes
  const fsWithList = {
    readTextFile: async (path: string) => {
      if (path === VIRTUAL_USER_SETTINGS_PATH) {
        return stringifySettingsObject(configurationStore.getUserValues())
      }
      if (path === VIRTUAL_PROJECT_SETTINGS_PATH) {
        return stringifySettingsObject(configurationStore.getProjectValues())
      }
      return bridge.readTextFile(path)
    },
    writeTextFile: async (path: string, content: string) => {
      if (path === VIRTUAL_USER_SETTINGS_PATH) {
        const { parseSettingsObject } = await import('./configuration-layers')
        await configurationStore.replaceLayer('user', parseSettingsObject(content))
        return
      }
      if (path === VIRTUAL_PROJECT_SETTINGS_PATH) {
        const { parseSettingsObject } = await import('./configuration-layers')
        await configurationStore.replaceLayer('project', parseSettingsObject(content))
        return
      }
      return bridge.writeTextFile(path, content)
    },
    exists: async (path: string) => {
      if (isVirtualSettingsPath(path)) return true
      return bridge.exists(path)
    },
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
            if (isVirtualSettingsPath(path)) {
              const content =
                path === VIRTUAL_USER_SETTINGS_PATH
                  ? stringifySettingsObject(configurationStore.getUserValues())
                  : stringifySettingsObject(configurationStore.getProjectValues())
              return new TextEncoder().encode(content).byteLength
            }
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
  fileValidationRegistry.bindServices(lspRegistry, documentManager)

  let openProjectTask: Promise<import('@4d/ide-extension-api').ProjectInfo> | null = null
  let openProjectTaskPath: string | null = null
  let configurationReady: Promise<void> | null = null

  function ensureConfiguration(): Promise<void> {
    if (!configurationReady) {
      configurationReady = configurationStore.initialize(persistence).then(() => {
        applyLayoutFromConfiguration(store)
        let settingsJsonSyncQueued = false
        configurationStore.onDidChangeConfiguration((event) => {
          if (event.key === 'workbench.layout') {
            applyLayoutFromConfiguration(store)
            return
          }
          if (settingsJsonSyncQueued) return
          settingsJsonSyncQueued = true
          queueMicrotask(() => {
            settingsJsonSyncQueued = false
            const root = configurationStore.getProjectRoot()
            void reloadOpenSettingsJsonDocuments({
              documentManager,
              paths: collectSettingsJsonPaths({
                userFilePath: persistence.userFilePath(),
                projectFilePath: root ? persistence.projectFilePath(root) : null,
              }),
              onChange: (change) => store.getState().onDocumentChange(change),
            })
          })
        })
      })
    }
    return configurationReady
  }

  // Kick off load immediately; callers await via openProject / explicit ready.
  void ensureConfiguration()

  async function doOpenProject(projectFilePath: string) {
    await ensureConfiguration()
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
        store.getState().setProject(info, { clearTabs: true })
        await configurationStore.setProjectRoot(info.rootPath)

        // Persist/restore integrated terminals per project root.
        const { useTerminalStore } = await import('../workbench/terminal')
        await useTerminalStore.getState().switchProject(info.rootPath)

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
    } else if (current) {
      // Same project (boot rebind / Strict Mode): bind terminal store to this root.
      const { useTerminalStore } = await import('../workbench/terminal')
      await useTerminalStore.getState().switchProject(current.rootPath)
      if (lspRegistry.isConnected('4d')) {
        return current
      }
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
      // Flush + tear down live PTYs, but keep this project's snapshot for reopen.
      const { useTerminalStore } = await import('../workbench/terminal')
      await useTerminalStore.getState().switchProject(null)
      documentManager.closeAll()
      documentHistoryManager.clearAll()
      projectManager.closeProject()
      store.getState().setProject(null)
      await configurationStore.setProjectRoot(null)
      window.dispatchEvent(new CustomEvent('ide-explorer-refresh'))
    },
  }

  return { projectManager, documentManager, workspace, lspRegistry }
}

/** Awaitable for hosts that need settings before bootstrap (reopen last project). */
export function whenConfigurationReady(): Promise<void> {
  // createIdeServices always starts ensureConfiguration; poll readiness.
  if (configurationStore.isReady()) return Promise.resolve()
  return new Promise((resolve) => {
    const started = Date.now()
    const tick = () => {
      if (configurationStore.isReady() || Date.now() - started > 15_000) {
        resolve()
        return
      }
      setTimeout(tick, 10)
    }
    tick()
  })
}
