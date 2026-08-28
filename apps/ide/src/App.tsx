import {
  ExtensionHost,
  IdeI18nProvider,
  IdeNativeBridgeProvider,
  IdeWorkbench,
  configurationStore,
  getLastRecentProject,
  useWorkbenchStore,
  type IdeServices,
} from '@4d/ide-host'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createTauriBridge } from './lib/tauri-bridge'
import { loadBuiltInExtensions } from './lib/extension-loader'
import { wireIdeEvents } from './lib/ide-events'

export function IdeApp() {
  const bridge = useMemo(() => createTauriBridge(), [])
  const hostRef = useRef<ExtensionHost | null>(null)
  const servicesRef = useRef<IdeServices | null>(null)
  const reopenedRef = useRef(false)
  const [ready, setReady] = useState(false)
  const [, bump] = useState(0)

  const openProjectByPath = useCallback(
    async (path: string) => {
      const services = servicesRef.current
      if (!services) return
      try {
        await services.workspace.openProject(path)
      } catch (error) {
        useWorkbenchStore.getState().setToast({
          type: 'error',
          message: error instanceof Error ? error.message : String(error),
        })
      }
    },
    [],
  )

  useEffect(() => {
    let cancelled = false
    const host = new ExtensionHost(bridge, loadBuiltInExtensions())
    hostRef.current = host
    void host.start().then((services) => {
      if (cancelled) return
      servicesRef.current = services
      setReady(true)
    })

    const cleanup = wireIdeEvents({
      bridge,
      getServices: () => servicesRef.current,
      executeCommand: (id, ...args) => useWorkbenchStore.getState().executeCommand(id, ...args),
      chat: (messages) => bridge.aiChat(messages),
    })

    const refreshTool4dStatus = async () => {
      const configured = configurationStore.get<string>('4d.preferences.tool4dPath')?.trim()
      if (configured) {
        const valid = await bridge.validateTool4dPath(configured)
        useWorkbenchStore.getState().setStatusItem(
          'right.4d.tool4d',
          valid ? `tool4d: ${configured}` : 'tool4d: invalid path',
        )
        return
      }

      const result = await bridge.discoverTool4d()
      useWorkbenchStore.getState().setStatusItem(
        'right.4d.tool4d',
        result.path ? `tool4d: ${result.version ?? 'ready'}` : 'tool4d: not found',
      )
    }

    void refreshTool4dStatus()

    const onConfigChange = (event: { key: string }) => {
      if (event.key === '4d.preferences.tool4dPath') void refreshTool4dStatus()
    }
    const unsubscribe = configurationStore.onDidChangeConfiguration(onConfigChange)

    return () => {
      cancelled = true
      unsubscribe()
      cleanup()
      host.dispose()
    }
  }, [bridge])

  useEffect(() => {
    if (!ready || reopenedRef.current || !servicesRef.current) return
    reopenedRef.current = true

    const reopenLast = configurationStore.get<boolean>('4d.preferences.reopenLastProject') ?? true
    if (!reopenLast) return

    const last = getLastRecentProject()
    if (!last) return

    void bridge.exists(last.projectFilePath).then((exists) => {
      if (exists) void openProjectByPath(last.projectFilePath)
    })
  }, [ready, bridge, openProjectByPath])

  const openProject = useCallback(async () => {
    const path = await bridge.pickProjectFile()
    if (!path) return
    await openProjectByPath(path)
  }, [bridge, openProjectByPath])

  const getDocument = useCallback((uri: Parameters<IdeServices['documentManager']['get']>[0]) => {
    return servicesRef.current?.documentManager.get(uri)
  }, [])

  const onChange = useCallback((uri: Parameters<IdeServices['documentManager']['update']>[0], value: string) => {
    const manager = servicesRef.current?.documentManager
    if (!manager) return
    manager.update(uri, value)
    useWorkbenchStore.getState().onDocumentChange({
      uri,
      content: value,
      isDirty: true,
    })
  }, [])

  const onSaveDocument = useCallback(async (uri: Parameters<IdeServices['documentManager']['save']>[0]) => {
    const manager = servicesRef.current?.documentManager
    if (!manager) return
    await manager.save(uri)
    const doc = manager.get(uri)
    if (doc) {
      useWorkbenchStore.getState().onDocumentChange({
        uri,
        content: doc.content,
        isDirty: false,
      })
    }
  }, [])

  const onSaveAll = useCallback(async () => {
    await servicesRef.current?.documentManager.saveAll()
    bump((n) => n + 1)
  }, [])

  if (!ready) {
    return (
      <div className="flex h-screen items-center justify-center bg-background text-muted-foreground">
        Loading 4D IDE…
      </div>
    )
  }

  return (
    <IdeNativeBridgeProvider bridge={bridge}>
      <IdeI18nProvider>
        <IdeWorkbench
          onOpenProject={() => void openProject()}
          onOpenProjectPath={(path) => void openProjectByPath(path)}
          onSaveAll={() => void onSaveAll()}
          getDocument={getDocument}
          onChange={onChange}
          onSaveDocument={onSaveDocument}
        />
      </IdeI18nProvider>
    </IdeNativeBridgeProvider>
  )
}
