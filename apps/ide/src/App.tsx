import type { DocumentChangeOptions } from '@4d/ide-extension-api'
import { createUri } from '@4d/ide-extension-api'
import {
  configurationStore,
  ExtensionHost,
  getIdeHostEnvironment,
  getLastRecentProject,
  IdeI18nProvider,
  IdeNativeBridgeProvider,
  type IdeServices,
  IdeSplashScreen,
  IdeWorkbench,
  isExtensionsTabPath,
  isSettingsTabPath,
  reconcileOpenDocumentsWithDisk,
  recordDocumentEdit,
  redoActiveDocument,
  undoActiveDocument,
  useWorkbenchStore,
} from '@4d/ide-host'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AboutDialog } from './components/AboutDialog'
import { IdeUpdaterController } from './components/IdeUpdaterController'
import { IdeUpdateStatusControl } from './components/IdeUpdateStatusControl'
import { loadBuiltInExtensions } from './lib/extension-loader'
import { wireIdeEvents } from './lib/ide-events'
import { IdeNativeMenu } from './lib/ide-native-menu'
import { createTauriBridge } from './lib/tauri-bridge'

function isVirtualWorkbenchTab(path: string, editorId?: string | null): boolean {
  return (
    isSettingsTabPath(path) ||
    isExtensionsTabPath(path) ||
    editorId === 'workbench.settings' ||
    editorId === 'workbench.extensions'
  )
}

/** Browser FS roots are virtual paths under `/browser/…`. */
function isBrowserProjectPath(path: string): boolean {
  return path.replace(/\\/g, '/').startsWith('/browser/')
}

export function IdeApp() {
  const bridge = useMemo(() => createTauriBridge(), [])
  const hostRef = useRef<ExtensionHost | null>(null)
  const servicesRef = useRef<IdeServices | null>(null)
  const [hostReady, setHostReady] = useState(false)
  const [bootstrapped, setBootstrapped] = useState(false)
  const isRestoringSession = useWorkbenchStore((s) => s.isRestoringSession)
  const splashMessageKey = useWorkbenchStore((s) => s.splashMessageKey)
  const [lspRegistry, setLspRegistry] = useState<IdeServices['lspRegistry'] | undefined>()
  const [servicesEpoch, setServicesEpoch] = useState(0)
  const [documentsRevision, setDocumentsRevision] = useState(0)
  const tabs = useWorkbenchStore((s) => s.tabs)

  const bumpDocuments = useCallback(() => {
    setDocumentsRevision((revision) => revision + 1)
  }, [])

  const openProjectByPath = useCallback(
    async (path: string) => {
      const services = servicesRef.current
      if (!services) {
        throw new Error('4D Code services are not ready yet')
      }
      const store = useWorkbenchStore.getState()
      if (!store.isRestoringSession) {
        store.setRestoringSession(true, 'splash.opening')
      }
      try {
        await services.workspace.openProject(path)
        bumpDocuments()
      } finally {
        // Clears splash for same-project no-ops (doOpenProject skips its own finally).
        useWorkbenchStore.getState().setRestoringSession(false)
      }
    },
    [bumpDocuments]
  )

  useEffect(() => {
    if (typeof window === 'undefined' || !('__TAURI_INTERNALS__' in window)) return
    useWorkbenchStore.getState().registerStatusBarComponent('ide.updater', IdeUpdateStatusControl, {
      alignment: 'left',
      priority: 1000,
    })
    return () => {
      useWorkbenchStore.getState().unregisterStatusBarComponent('ide.updater')
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    const host = new ExtensionHost(bridge, loadBuiltInExtensions())
    hostRef.current = host
    void host.start().then((services) => {
      if (cancelled) {
        host.dispose()
        return
      }
      servicesRef.current = services
      setLspRegistry(services.lspRegistry)
      setServicesEpoch((epoch) => epoch + 1)
      setHostReady(true)
    })

    const cleanup = wireIdeEvents({
      bridge,
      getServices: () => servicesRef.current,
      executeCommand: (id, ...args) => useWorkbenchStore.getState().executeCommand(id, ...args),
      onDocumentsOpened: bumpDocuments,
    })

    return () => {
      cancelled = true
      cleanup()
      host.dispose()
      if (hostRef.current === host) {
        hostRef.current = null
        servicesRef.current = null
      }
    }
  }, [bridge, bumpDocuments])

  useEffect(() => {
    if (!hostReady || servicesEpoch === 0) return
    const services = servicesRef.current
    if (!services) return

    let cancelled = false
    let unlistenOpened: (() => void) | undefined
    setBootstrapped(false)

    const openFromOsPaths = async (paths: string[]) => {
      const projectPath = paths.find((path) => /\.4dproject$/i.test(path))
      if (!projectPath || cancelled) return false
      try {
        await services.workspace.openProject(projectPath)
        bumpDocuments()
        return useWorkbenchStore.getState().project != null
      } catch (error) {
        console.warn('[ide] failed to open project from OS:', error)
        return false
      }
    }

    const openLastRecentProject = async () => {
      const reopenLast = configurationStore.get<boolean>('4d.preferences.reopenLastProject') ?? true
      if (!reopenLast) return false

      const last = getLastRecentProject()
      if (!last) return false

      // Desktop absolute paths are not readable from the browser virtual FS.
      if (getIdeHostEnvironment() === 'browser' && !isBrowserProjectPath(last.projectFilePath)) {
        return false
      }

      // Retry exists once — Tauri FS can briefly fail during early startup.
      let exists = await bridge.exists(last.projectFilePath).catch(() => false)
      if (!exists) {
        await new Promise((resolve) => setTimeout(resolve, 50))
        if (cancelled) return false
        exists = await bridge.exists(last.projectFilePath).catch(() => false)
      }
      if (!exists || cancelled) return false

      try {
        await services.workspace.openProject(last.projectFilePath)
        bumpDocuments()
        return useWorkbenchStore.getState().project != null
      } catch (error) {
        console.warn('[ide] failed to reopen last project:', error)
        return false
      }
    }

    void (async () => {
      try {
        let openedFromOs = false
        try {
          const { invoke } = await import('@tauri-apps/api/core')
          const pending = await invoke<string[]>('take_opened_project_paths')
          if (cancelled) return
          openedFromOs = await openFromOsPaths(pending)
        } catch {
          // Web / non-Tauri shell — ignore
        }

        if (!openedFromOs && !cancelled) {
          const { project, tabs: openTabs } = useWorkbenchStore.getState()

          if (
            project &&
            getIdeHostEnvironment() === 'browser' &&
            !isBrowserProjectPath(project.projectFilePath)
          ) {
            useWorkbenchStore.getState().setProject(null)
            await openLastRecentProject()
          } else if (project) {
            // Store still has a project (e.g. Strict Mode remount) — rebind to this host.
            for (const tab of openTabs) {
              if (isVirtualWorkbenchTab(tab.uri.path, tab.editorId)) {
                await services.documentManager.open(tab.uri, {
                  languageId: tab.languageId,
                  content: '',
                })
              } else {
                await services.documentManager.open(tab.uri, { languageId: tab.languageId })
              }
            }
            if (!cancelled) bumpDocuments()
            try {
              await services.workspace.openProject(project.projectFilePath)
              if (!cancelled) bumpDocuments()
            } catch (error) {
              console.warn('[ide] failed to rebind open project:', error)
              useWorkbenchStore.getState().setProject(null)
              if (!cancelled) await openLastRecentProject()
            }
          } else {
            await openLastRecentProject()
          }
        }

        try {
          const { listen } = await import('@tauri-apps/api/event')
          unlistenOpened = await listen<string[]>('ide-open-project', (event) => {
            void openFromOsPaths(event.payload)
          })
        } catch {
          // Web / non-Tauri shell — ignore
        }
      } finally {
        if (!cancelled) setBootstrapped(true)
      }
    })()

    return () => {
      cancelled = true
      unlistenOpened?.()
    }
  }, [hostReady, servicesEpoch, bridge, bumpDocuments])

  useEffect(() => {
    const services = servicesRef.current
    if (!hostReady || !bootstrapped || !services || tabs.length === 0) return
    let cancelled = false

    void (async () => {
      for (const tab of tabs) {
        if (isVirtualWorkbenchTab(tab.uri.path, tab.editorId)) {
          await services.documentManager.open(tab.uri, {
            languageId: tab.languageId,
            content: '',
          })
        } else {
          await services.documentManager.open(tab.uri, { languageId: tab.languageId })
        }
      }
      if (!cancelled) bumpDocuments()
    })()

    return () => {
      cancelled = true
    }
  }, [hostReady, bootstrapped, tabs, bumpDocuments])

  const openProject = useCallback(async () => {
    const store = useWorkbenchStore.getState()
    store.setRestoringSession(true, 'splash.opening')
    try {
      const path = await bridge.pickProjectFile()
      if (!path) {
        store.setRestoringSession(false)
        return
      }
      await openProjectByPath(path)
    } catch (error) {
      store.setRestoringSession(false)
      // User dismissed the picker (AbortError) — stay silent.
      if (error instanceof DOMException && error.name === 'AbortError') return
      useWorkbenchStore.getState().setToast({
        type: 'error',
        message: error instanceof Error ? error.message : String(error),
      })
    }
  }, [bridge, openProjectByPath])

  const closeProject = useCallback(async () => {
    const services = servicesRef.current
    if (!services) return
    try {
      await services.workspace.closeProject()
      bumpDocuments()
    } catch (error) {
      useWorkbenchStore.getState().setToast({
        type: 'error',
        message: error instanceof Error ? error.message : String(error),
      })
    }
  }, [bumpDocuments])

  const getDocument = useCallback((uri: Parameters<IdeServices['documentManager']['get']>[0]) => {
    return servicesRef.current?.documentManager.get(uri)
  }, [])

  const ensureDocumentOpen = useCallback(
    async (uri: Parameters<IdeServices['documentManager']['open']>[0]) => {
      const services = servicesRef.current
      if (!services) return
      const tab = useWorkbenchStore.getState().tabs.find((item) => item.uri.path === uri.path)
      if (services.documentManager.get(uri)) return
      if (isVirtualWorkbenchTab(uri.path, tab?.editorId)) {
        await services.documentManager.open(uri, {
          languageId: tab?.languageId ?? 'plaintext',
          content: '',
        })
      } else {
        await services.documentManager.open(uri, { languageId: tab?.languageId })
      }
      bumpDocuments()
    },
    [bumpDocuments]
  )

  const onChange = useCallback(
    (
      uri: Parameters<IdeServices['documentManager']['update']>[0],
      value: string,
      options?: DocumentChangeOptions
    ) => {
      const manager = servicesRef.current?.documentManager
      if (!manager) return
      const existing = manager.get(uri)
      const before = existing?.content ?? ''
      recordDocumentEdit(uri.path, before, value, options)
      manager.update(uri, value)
      useWorkbenchStore.getState().onDocumentChange({
        uri,
        content: value,
        isDirty: true,
      })
      // Custom editors (non-Monaco) are controlled from getDocument — re-render them.
      bumpDocuments()
    },
    [bumpDocuments]
  )

  const applyHistoryRestore = useCallback(
    (result: NonNullable<ReturnType<typeof undoActiveDocument>>) => {
      const manager = servicesRef.current?.documentManager
      if (!manager) return
      const targetUri = createUri(result.path)
      manager.update(targetUri, result.content)
      if (result.viewStateKey) {
        useWorkbenchStore.getState().setEditorViewState(result.viewStateKey, result.viewState)
      }
      useWorkbenchStore.getState().onDocumentChange({
        uri: targetUri,
        content: result.content,
        isDirty: true,
      })
      bumpDocuments()
    },
    [bumpDocuments]
  )

  const onUndo = useCallback(() => {
    const manager = servicesRef.current?.documentManager
    if (!manager) return
    const result = undoActiveDocument((path) => manager.get(createUri(path))?.content)
    if (result) applyHistoryRestore(result)
  }, [applyHistoryRestore])

  const onRedo = useCallback(() => {
    const manager = servicesRef.current?.documentManager
    if (!manager) return
    const result = redoActiveDocument((path) => manager.get(createUri(path))?.content)
    if (result) applyHistoryRestore(result)
  }, [applyHistoryRestore])

  const onSaveDocument = useCallback(
    async (uri: Parameters<IdeServices['documentManager']['save']>[0]) => {
      const manager = servicesRef.current?.documentManager
      if (!manager) return
      const path = uri.path.replace(/\\/g, '/')
      if (
        path.toLowerCase().endsWith('.4dm') &&
        configurationStore.get<boolean>('4d.method.formatOnSave') === true
      ) {
        const activePath = manager.getActive()?.uri.path.replace(/\\/g, '/')
        if (activePath === path) {
          try {
            await useWorkbenchStore.getState().executeCommand('4d.method.format')
          } catch (error) {
            console.warn('[ide] format on save failed:', error)
          }
        }
      }
      await manager.save(uri)
      const doc = manager.get(uri)
      if (doc) {
        useWorkbenchStore.getState().onDocumentChange({
          uri,
          content: doc.content,
          isDirty: false,
          deletedFromDisk: false,
        })
      }
      bumpDocuments()
    },
    [bumpDocuments]
  )

  const onSaveAll = useCallback(async () => {
    const manager = servicesRef.current?.documentManager
    if (!manager) return
    await manager.saveAll()
    for (const doc of manager.listOpen()) {
      useWorkbenchStore.getState().onDocumentChange({
        uri: doc.uri,
        content: doc.content,
        isDirty: doc.isDirty,
        deletedFromDisk: doc.deletedFromDisk,
      })
    }
    bumpDocuments()
  }, [bumpDocuments])

  useEffect(() => {
    return useWorkbenchStore.getState().subscribeDocumentChange(() => {
      bumpDocuments()
    }).dispose
  }, [bumpDocuments])

  useEffect(() => {
    if (!hostReady || !bootstrapped) return

    const reconcile = (paths?: readonly string[]) => {
      const services = servicesRef.current
      if (!services) return
      void reconcileOpenDocumentsWithDisk({
        documentManager: services.documentManager,
        exists: (path) => bridge.exists(path),
        paths,
        closeWhenFileRemoved:
          configurationStore.get<boolean>('4d.preferences.closeTabWhenFileRemoved') === true,
        onCloseRemoved: (path) => {
          useWorkbenchStore.getState().closeTabsMatchingPath(path, { force: true })
          bumpDocuments()
        },
        onChange: (event) => {
          useWorkbenchStore.getState().onDocumentChange(event)
          bumpDocuments()
        },
      })
    }

    const onFocus = () => reconcile()
    const onVisibility = () => {
      if (document.visibilityState === 'visible') reconcile()
    }

    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onVisibility)
    reconcile()

    return () => {
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [hostReady, bootstrapped, bridge, bumpDocuments])

  const projectRoot = useWorkbenchStore((s) => s.project?.rootPath ?? s.project?.projectDir ?? null)

  useEffect(() => {
    if (!hostReady || !bootstrapped || !projectRoot) return

    let timer: ReturnType<typeof setTimeout> | null = null
    const pending = new Set<string>()

    const flush = () => {
      timer = null
      const paths = [...pending]
      pending.clear()
      const services = servicesRef.current
      if (!services) return
      void (async () => {
        await reconcileOpenDocumentsWithDisk({
          documentManager: services.documentManager,
          exists: (path) => bridge.exists(path),
          paths: paths.length > 0 ? paths : undefined,
          closeWhenFileRemoved:
            configurationStore.get<boolean>('4d.preferences.closeTabWhenFileRemoved') === true,
          onCloseRemoved: (path) => {
            useWorkbenchStore.getState().closeTabsMatchingPath(path, { force: true })
            bumpDocuments()
          },
          onChange: (event) => {
            useWorkbenchStore.getState().onDocumentChange(event)
            bumpDocuments()
          },
        })
        // Rebuild explorer tree before UI refresh — otherwise getTree() stays stale
        // (external Finder deletes keep looking like they exist until manual refresh).
        await services.projectManager.refresh()
        window.dispatchEvent(new CustomEvent('ide-explorer-refresh'))
      })()
    }

    const unwatch = bridge.watch(projectRoot, (event) => {
      pending.add(event.path)
      if (timer) clearTimeout(timer)
      timer = setTimeout(flush, 150)
    })

    return () => {
      unwatch()
      if (timer) clearTimeout(timer)
    }
  }, [hostReady, bootstrapped, projectRoot, bridge, bumpDocuments])

  const showSplash = !hostReady || !bootstrapped || isRestoringSession
  const splashKey = !hostReady || !bootstrapped ? 'splash.starting' : splashMessageKey

  return (
    <IdeNativeBridgeProvider bridge={bridge}>
      <IdeI18nProvider>
        <IdeNativeMenu />
        <AboutDialog />
        {typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window ? (
          <IdeUpdaterController />
        ) : null}
        {showSplash ? (
          <IdeSplashScreen messageKey={splashKey} />
        ) : (
          <IdeWorkbench
            onOpenProject={() => void openProject()}
            onOpenProjectPath={(path) => {
              void openProjectByPath(path).catch((error) => {
                useWorkbenchStore.getState().setToast({
                  type: 'error',
                  message: error instanceof Error ? error.message : String(error),
                })
              })
            }}
            onCloseProject={() => void closeProject()}
            onSaveAll={() => void onSaveAll()}
            appVersion={__APP_VERSION__}
            getDocument={getDocument}
            documentsRevision={documentsRevision}
            ensureDocumentOpen={ensureDocumentOpen}
            lspRegistry={lspRegistry}
            onChange={onChange}
            onSaveDocument={onSaveDocument}
            onUndo={onUndo}
            onRedo={onRedo}
          />
        )}
      </IdeI18nProvider>
    </IdeNativeBridgeProvider>
  )
}
