import type {
  AiApplyPatchOptions,
  AiApplyPatchResult,
  AiToolDefinition,
  CatalogSummary,
  DocumentChangeEvent,
  ExtensionContext,
  ExtensionManifest,
  FileChangeEvent,
  LspDiagnostic,
} from '@4d/ide-extension-api'
import { toDisposable } from '@4d/ide-extension-api'
import { DocumentManager, ProjectManager } from '@4d/ide-project'
import { LspClient, Tool4dManager } from '@4d/ide-protocol'
import type { ComponentType } from 'react'
import type { EditorPaneProps, ViewPaneProps } from '@4d/ide-extension-api'
import type { NativeBridge } from './native-bridge'
import type { WorkbenchStore } from '../workbench/workbench-store'

export function createExtensionContext(
  bridge: NativeBridge,
  manifest: ExtensionManifest,
  store: WorkbenchStore,
): ExtensionContext {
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

  let lspClient: LspClient | null = null
  let lspSessionId: string | null = null
  const diagnostics = new Map<string, LspDiagnostic[]>()
  const aiTools = new Map<string, AiToolDefinition>()

  const emitDocumentChange = (event: DocumentChangeEvent) => {
    store.getState().onDocumentChange(event)
  }

  const subscriptions: ExtensionContext['subscriptions'] = []

  const ctx: ExtensionContext = {
    subscriptions,
    workspace: {
      onDidOpenProject: (listener) => {
        return store.getState().subscribeProjectOpen(listener)
      },
      onDidCloseProject: (listener) => {
        return store.getState().subscribeProjectClose(listener)
      },
      getProject: () => projectManager.getInfo(),
      openProject: async (projectFilePath) => {
        const info = await projectManager.openProject(projectFilePath)
        store.getState().setProject(info)
        const session = await tool4d.spawn({ projectFilePath })
        lspSessionId = session.sessionId
        const transport = tool4d.createTransport(session.sessionId)
        lspClient = new LspClient({
          transport,
          rootUri: `file://${info.rootPath}`,
        })
        await lspClient.initialize({ projectFilePath })
        return info
      },
      closeProject: async () => {
        if (lspSessionId) {
          await tool4d.stop(lspSessionId)
          lspSessionId = null
          lspClient = null
        }
        projectManager.closeProject()
        store.getState().setProject(null)
      },
    },
    window: {
      showInformationMessage: (message) => store.getState().setToast({ type: 'info', message }),
      showErrorMessage: (message) => store.getState().setToast({ type: 'error', message }),
      registerEditorProvider: (contributionId, component) => {
        store.getState().registerEditor(contributionId, component as ComponentType<EditorPaneProps>)
        return toDisposable(() => store.getState().unregisterEditor(contributionId))
      },
      registerViewProvider: (location, viewId, component) => {
        store.getState().registerView(location, viewId, component as ComponentType<ViewPaneProps>)
        return toDisposable(() => store.getState().unregisterView(location, viewId))
      },
      openEditor: async (uri, options?) => {
        const doc = await documentManager.open(uri)
        store.getState().openTab(uri, doc.languageId, options)
        documentManager.setActive(uri)
      },
      setStatusBarItem: (id, text) => {
        store.getState().setStatusItem(id, text)
        return toDisposable(() => store.getState().removeStatusItem(id))
      },
      showPanel: (id) => store.getState().setActivePanel(id),
    },
    commands: {
      registerCommand: (id, handler) => {
        store.getState().registerCommand(id, handler)
        return toDisposable(() => store.getState().unregisterCommand(id))
      },
      executeCommand: (id, ...args) => store.getState().executeCommand(id, ...args),
    },
    documents: {
      onDidChange: (listener) => store.getState().subscribeDocumentChange(listener),
      get: (uri) => documentManager.get(uri),
      open: async (uri) => {
        const doc = await documentManager.open(uri)
        emitDocumentChange({ uri, content: doc.content, isDirty: doc.isDirty })
        return doc
      },
      save: async (uri) => {
        await documentManager.save(uri)
        const doc = documentManager.get(uri)
        if (doc) emitDocumentChange({ uri, content: doc.content, isDirty: false })
      },
      saveAll: async () => {
        await documentManager.saveAll()
        for (const doc of documentManager.listOpen()) {
          emitDocumentChange({ uri: doc.uri, content: doc.content, isDirty: doc.isDirty })
        }
      },
      applyEdit: async (uri, newContent) => {
        await documentManager.applyEdit(uri, newContent)
        const doc = documentManager.get(uri)
        if (doc) emitDocumentChange({ uri, content: doc.content, isDirty: doc.isDirty })
      },
      getActiveDocument: () => documentManager.getActive(),
      setActiveDocument: (uri) => {
        documentManager.setActive(uri)
        store.getState().setActiveTab(uri)
      },
    },
    project: {
      getInfo: () => projectManager.getInfo(),
      getTree: () => projectManager.getTree(),
      refresh: () => projectManager.refresh(),
      resolveRelativePath: (relative) => projectManager.resolveRelativePath(relative),
    },
    fs: fsWithList,
    lsp: {
      start: async (options) => {
        const session = await tool4d.spawn(options)
        lspSessionId = session.sessionId
        return session
      },
      stop: async (sessionId) => tool4d.stop(sessionId),
      sendRequest: async (_sessionId, method, params) => {
        if (!lspClient) throw new Error('LSP not started')
        if (method === 'textDocument/completion') {
          const doc = documentManager.getActive()
          if (!doc) return null
          const position = (params as { position?: { line: number; character: number } })?.position
          return lspClient.completion(doc.uri, position?.line ?? 0, position?.character ?? 0)
        }
        return null
      },
      sendNotification: async (sessionId, method, params) => {
        void sessionId
        void method
        void params
      },
      onNotification: () => toDisposable(() => {}),
      getDiagnostics: (uri) => lspClient?.getDiagnostics(uri) ?? diagnostics.get(uri.path) ?? [],
    },
    debug: {
      start: (config) => bridge.dapStart(config),
      stop: (sessionId) => bridge.dapStop(sessionId),
      sendRequest: async (sessionId, command, arguments_) => {
        void sessionId
        void command
        void arguments_
        return null
      },
      onEvent: (sessionId, handler) => {
        const dispose = bridge.dapSubscribe(sessionId, (msg) => handler(JSON.parse(msg)))
        return toDisposable(dispose)
      },
    },
    ai: {
      registerTool: (tool) => {
        aiTools.set(tool.name, tool)
        return toDisposable(() => aiTools.delete(tool.name))
      },
      chat: async (messages) => {
        const last = messages.at(-1)?.content ?? ''
        return `AI stub: received "${last.slice(0, 80)}"`
      },
      applyPatch: async (options: AiApplyPatchOptions): Promise<AiApplyPatchResult> => {
        try {
          const current = await documentManager.open(options.uri)
          const updated = applyUnifiedPatch(current.content, options.patch)
          await documentManager.applyEdit(options.uri, updated)
          emitDocumentChange({ uri: options.uri, content: updated, isDirty: true })
          return { ok: true }
        } catch (error) {
          return { ok: false, error: error instanceof Error ? error.message : String(error) }
        }
      },
      getCatalogSummary: async (): Promise<CatalogSummary | null> => {
        const info = projectManager.getInfo()
        if (!info) return null
        const catalogPath = `${info.sourcesPath}/catalog.4DCatalog`
        if (!(await bridge.exists(catalogPath))) return null
        const xml = await bridge.readTextFile(catalogPath)
        const { parseCatalogXml, parseCatalogSummary } = await import('@4d/ide-project')
        return parseCatalogSummary(parseCatalogXml(xml))
      },
    },
  }

  void manifest
  return ctx
}

function applyUnifiedPatch(content: string, patch: string): string {
  if (patch.startsWith('@@') || patch.includes('\n+') || patch.includes('\n-')) {
    const lines = content.split('\n')
    const patchLines = patch.split('\n')
    let lineIndex = 0
    for (const line of patchLines) {
      if (line.startsWith('@@')) continue
      if (line.startsWith('+')) {
        lines.splice(lineIndex, 0, line.slice(1))
        lineIndex += 1
      } else if (line.startsWith('-')) {
        lines.splice(lineIndex, 1)
      } else if (line.startsWith(' ')) {
        lineIndex += 1
      }
    }
    return lines.join('\n')
  }
  return patch
}
