import {
  ExtensionHost,
  IdeI18nProvider,
  IdeWorkbench,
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
  const [ready, setReady] = useState(false)
  const [, bump] = useState(0)

  useEffect(() => {
    const host = new ExtensionHost(bridge, loadBuiltInExtensions())
    hostRef.current = host
    void host.start().then((services) => {
      servicesRef.current = services
      setReady(true)
    })

    const cleanup = wireIdeEvents({
      bridge,
      getServices: () => servicesRef.current,
      executeCommand: (id, ...args) => useWorkbenchStore.getState().executeCommand(id, ...args),
      chat: (messages) => bridge.aiChat(messages),
    })

    void bridge.discoverTool4d().then((result) => {
      useWorkbenchStore.getState().setStatusItem(
        'right.4d.tool4d',
        result.path ? `tool4d: ${result.version ?? 'ready'}` : 'tool4d: not found',
      )
    })

    return () => {
      cleanup()
      host.dispose()
    }
  }, [bridge])

  const openProject = useCallback(async () => {
    const services = servicesRef.current
    if (!services) return
    const path = await bridge.pickProjectFile()
    if (!path) return
    try {
      await services.workspace.openProject(path)
    } catch (error) {
      useWorkbenchStore.getState().setToast({
        type: 'error',
        message: error instanceof Error ? error.message : String(error),
      })
    }
  }, [bridge])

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
    <IdeI18nProvider>
      <IdeWorkbench
        onOpenProject={() => void openProject()}
        onSaveAll={() => void onSaveAll()}
        getDocument={getDocument}
        onChange={onChange}
        onSaveDocument={onSaveDocument}
      />
    </IdeI18nProvider>
  )
}
