import { createUri } from '@4d/ide-extension-api'
import {
  ExtensionHost,
  IdeI18nProvider,
  IdeWorkbench,
  useWorkbenchStore,
} from '@4d/ide-host'
import { DocumentManager, ProjectManager } from '@4d/ide-project'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createTauriBridge } from './lib/tauri-bridge'
import { loadBuiltInExtensions } from './lib/extension-loader'
import { wireIdeEvents } from './lib/ide-events'

export function IdeApp() {
  const bridge = useMemo(() => createTauriBridge(), [])
  const hostRef = useRef<ExtensionHost | null>(null)
  const projectManagerRef = useRef<ProjectManager | null>(null)
  const documentManagerRef = useRef<DocumentManager | null>(null)
  const [ready, setReady] = useState(false)
  const [, bump] = useState(0)

  useEffect(() => {
    const fs = {
      readTextFile: bridge.readTextFile.bind(bridge),
      writeTextFile: bridge.writeTextFile.bind(bridge),
      exists: bridge.exists.bind(bridge),
      listDir: bridge.listDir.bind(bridge),
      watch: (path: string, callback: Parameters<typeof bridge.watch>[1]) => ({
        dispose: bridge.watch(path, callback),
      }),
    }
    projectManagerRef.current = new ProjectManager({ fs })
    documentManagerRef.current = new DocumentManager(fs)

    const host = new ExtensionHost(bridge, loadBuiltInExtensions())
    hostRef.current = host
    void host.start().then(() => setReady(true))

    const cleanup = wireIdeEvents({
      bridge,
      projectManager: projectManagerRef.current,
      documentManager: documentManagerRef.current,
      executeCommand: (id, ...args) => useWorkbenchStore.getState().executeCommand(id, ...args),
      getProjectTree: () => projectManagerRef.current?.getTree() ?? [],
      chat: (messages) => bridge.aiChat(messages),
    })

    void bridge.discoverTool4d().then((result) => {
      useWorkbenchStore.getState().setStatusItem(
        '4d.tool4d',
        result.path ? `tool4d: ${result.version ?? 'ready'}` : 'tool4d: not found',
      )
    })

    return () => {
      cleanup()
      host.dispose()
    }
  }, [bridge])

  const openProject = useCallback(async () => {
    const path = await bridge.pickProjectFile()
    if (!path) return
    const info = await projectManagerRef.current?.openProject(path)
    if (!info) return
    useWorkbenchStore.getState().setProject(info)
    await bridge.lspStart({ projectFilePath: path })
    await projectManagerRef.current?.refresh()
  }, [bridge])

  const getDocument = useCallback((uri: ReturnType<typeof createUri>) => {
    return documentManagerRef.current?.get(uri)
  }, [])

  const onChange = useCallback((uri: ReturnType<typeof createUri>, value: string) => {
    const manager = documentManagerRef.current
    if (!manager) return
    manager.update(uri, value)
    useWorkbenchStore.getState().onDocumentChange({
      uri,
      content: value,
      isDirty: true,
    })
  }, [])

  const onSaveDocument = useCallback(async (uri: ReturnType<typeof createUri>) => {
    await documentManagerRef.current?.save(uri)
    const doc = documentManagerRef.current?.get(uri)
    if (doc) {
      useWorkbenchStore.getState().onDocumentChange({
        uri,
        content: doc.content,
        isDirty: false,
      })
    }
  }, [])

  const onSaveAll = useCallback(async () => {
    await documentManagerRef.current?.saveAll()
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
