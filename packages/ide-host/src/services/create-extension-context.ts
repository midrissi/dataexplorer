import type {
  AiApplyPatchOptions,
  AiApplyPatchResult,
  AiToolDefinition,
  CatalogSummary,
  DocumentChangeEvent,
  EditorPaneProps,
  ExtensionContext,
  ExtensionManifest,
  ViewPaneProps,
} from '@4d/ide-extension-api'
import { toDisposable } from '@4d/ide-extension-api'
import type { ComponentType } from 'react'
import { documentHistoryManager } from '../lib/document-history'
import { wrapExtensionComponent } from '../workbench/extension-surface'
import type { WorkbenchStore } from '../workbench/workbench-store'
import { configurationStore } from './configuration-store'
import type { IdeServices } from './create-ide-services'
import { reconcileOpenDocumentsWithDisk } from './document-disk-reconcile'
import {
  registerExtensionMessages,
  translateExtensionMessage,
  unregisterExtensionMessages,
} from './extension-i18n'
import { fileDecorationRegistry } from './file-decoration-registry'
import type { LspRegistry } from './lsp-registry'
import type { NativeBridge } from './native-bridge'
import { outputChannelService } from './output-channel-service'

export function createExtensionContext(
  services: IdeServices,
  bridge: NativeBridge,
  manifest: ExtensionManifest,
  store: WorkbenchStore,
  lspRegistry: LspRegistry
): ExtensionContext {
  const { projectManager, documentManager, workspace } = services
  const aiTools = new Map<string, AiToolDefinition>()

  if (manifest.messages) {
    registerExtensionMessages(manifest.id, manifest.messages)
  }
  const emitDocumentChange = (event: DocumentChangeEvent) => {
    store.getState().onDocumentChange(event)
  }

  const emitDoc = (doc: {
    uri: DocumentChangeEvent['uri']
    content: string
    isDirty: boolean
    deletedFromDisk?: boolean
  }) => {
    emitDocumentChange({
      uri: doc.uri,
      content: doc.content,
      isDirty: doc.isDirty,
      deletedFromDisk: doc.deletedFromDisk,
    })
  }

  const subscriptions: ExtensionContext['subscriptions'] = []

  const ctx: ExtensionContext = {
    subscriptions,
    workspace,
    window: {
      showInformationMessage: (message) => store.getState().setToast({ type: 'info', message }),
      showErrorMessage: (message, options) =>
        store.getState().setToast({
          type: 'error',
          message,
          id: options?.id,
          duration: options?.duration,
          action: options?.action,
        }),
      registerEditorProvider: (contributionId, component) => {
        store
          .getState()
          .registerEditor(
            contributionId,
            wrapExtensionComponent(manifest.id, component as ComponentType<EditorPaneProps>)
          )
        return toDisposable(() => store.getState().unregisterEditor(contributionId))
      },
      registerViewProvider: (location, viewId, component) => {
        store
          .getState()
          .registerView(
            location,
            viewId,
            wrapExtensionComponent(manifest.id, component as ComponentType<ViewPaneProps>)
          )
        return toDisposable(() => store.getState().unregisterView(location, viewId))
      },
      openEditor: async (uri, options?) => {
        const doc = await documentManager.open(uri, {
          languageId: options?.languageId,
          content: options?.content,
        })
        await lspRegistry.didOpen(doc)
        store.getState().openTab(uri, doc.languageId, options)
        documentManager.setActive(uri)
      },
      reopenEditor: async (uri, options?) => {
        const doc = await documentManager.open(uri, {
          languageId: options?.languageId,
          content: options?.content,
        })
        await lspRegistry.didOpen(doc)
        store.getState().openTab(uri, doc.languageId, options)
        documentManager.setActive(uri)
        emitDocumentChange({ uri, content: doc.content, isDirty: doc.isDirty })
      },
      setStatusBarItem: (id, text, options) => {
        store.getState().setStatusItem(id, text, options)
        return toDisposable(() => store.getState().removeStatusItem(id))
      },
      registerStatusBarItem: (id, component, options) => {
        store.getState().registerStatusBarComponent(id, component, options)
        return toDisposable(() => store.getState().unregisterStatusBarComponent(id))
      },
      showPanel: (id) => store.getState().setActivePanel(id),
      setViewBadge: (viewId, badge) => {
        store.getState().setViewBadge(viewId, badge)
        return toDisposable(() => store.getState().setViewBadge(viewId, null))
      },
      registerFileDecorationProvider: (provider) =>
        fileDecorationRegistry.register(manifest.id, provider),
      registerPaletteMode: (modeId, provider) => {
        store.getState().registerPaletteMode(modeId, provider)
        return toDisposable(() => store.getState().unregisterPaletteMode(modeId))
      },
    },
    i18n: {
      t: (key, params) => translateExtensionMessage(manifest.id, key, params),
      register: (catalog) => {
        registerExtensionMessages(manifest.id, catalog)
        return toDisposable(() => {
          // Runtime merges only — full unload clears via deactivate subscriptions.
        })
      },
    },
    env: {
      discoverTool4d: () => bridge.discoverTool4d(),
      validateTool4dPath: (path) => bridge.validateTool4dPath(path),
      pickTool4dFile: () => bridge.pickTool4dFile(),
      getFileUrl: (path) => bridge.getFileUrl(path),
      openExternalUrl: (url) => bridge.openExternalUrl(url),
      revealInFileManager: (path) => bridge.revealInFileManager(path),
    },
    process: {
      run: (options) => bridge.runProcess(options),
    },
    commands: {
      registerCommand: (id, handler) => {
        store.getState().registerCommand(id, async (...args) => {
          try {
            return await handler(...args)
          } catch (error) {
            console.error(`[extensions] command ${id} failed:`, error)
            store.getState().setToast({
              type: 'error',
              message: error instanceof Error ? error.message : `Command “${id}” failed.`,
            })
            return undefined
          }
        })
        return toDisposable(() => store.getState().unregisterCommand(id))
      },
      executeCommand: (id, ...args) => store.getState().executeCommand(id, ...args),
    },
    documents: {
      onDidChange: (listener) => store.getState().subscribeDocumentChange(listener),
      get: (uri) => documentManager.get(uri),
      open: async (uri, options?) => {
        const doc = await documentManager.open(uri, {
          languageId: options?.languageId,
          content: options?.content,
        })
        await lspRegistry.didOpen(doc)
        emitDoc(doc)
        return doc
      },
      setLanguageId: async (uri, languageId) => {
        await store.getState().executeCommand('workbench.setTabLanguage', uri, languageId)
      },
      save: async (uri) => {
        await documentManager.save(uri)
        const doc = documentManager.get(uri)
        if (doc) emitDoc(doc)
      },
      saveAll: async () => {
        await documentManager.saveAll()
        for (const doc of documentManager.listOpen()) {
          emitDoc(doc)
        }
      },
      applyEdit: async (uri, newContent) => {
        await documentManager.applyEdit(uri, newContent)
        const doc = documentManager.get(uri)
        if (doc) emitDoc(doc)
      },
      getActiveDocument: () => documentManager.getActive(),
      setActiveDocument: (uri) => {
        documentManager.setActive(uri)
        store.getState().setActiveTab(uri)
      },
      markDeletedMatchingPath: (path) => {
        for (const doc of documentManager.markDeletedMatchingPath(path)) {
          emitDoc(doc)
        }
      },
      closeMatchingPath: (path) => {
        documentManager.closeMatchingPath(path)
        documentHistoryManager.clearMatchingPath(path)
      },
    },
    project: {
      getInfo: () => projectManager.getInfo(),
      getTree: () => projectManager.getTree(),
      refresh: async () => {
        await projectManager.refresh()
        await reconcileOpenDocumentsWithDisk({
          documentManager,
          exists: (path) => bridge.exists(path),
          onChange: emitDocumentChange,
          closeWhenFileRemoved:
            configurationStore.get<boolean>('4d.preferences.closeTabWhenFileRemoved') === true,
          onCloseRemoved: (path) => {
            store.getState().closeTabsMatchingPath(path, { force: true })
          },
        })
        window.dispatchEvent(new CustomEvent('ide-explorer-refresh'))
      },
      applyExcludeGlobs: (onlyPatterns) => {
        projectManager.applyExcludeGlobs(onlyPatterns)
        window.dispatchEvent(new CustomEvent('ide-explorer-refresh'))
      },
      resolveRelativePath: (relative) => projectManager.resolveRelativePath(relative),
    },
    fs: {
      readTextFile: (path) => bridge.readTextFile(path),
      writeTextFile: (path, content) => bridge.writeTextFile(path, content),
      exists: (path) => bridge.exists(path),
      mkdir: (path, options) => bridge.mkdir(path, options),
      remove: (path, options) => bridge.remove(path, options),
      rename: (from, to) => bridge.rename(from, to),
      copy: (from, to) => bridge.copy(from, to),
      watch: (path, callback) => toDisposable(bridge.watch(path, callback)),
    },
    lsp: {
      registerProvider: (provider) => lspRegistry.registerProvider(provider),
      getClientForLanguage: (languageId) => lspRegistry.getClientForLanguage(languageId),
      getDiagnostics: (uri, languageId) => lspRegistry.getDiagnostics(uri, languageId),
      sendRequest: (languageId, method, params) =>
        lspRegistry.sendRequest(languageId, method, params),
      setSemanticTokensRefresh: (languageId, refresh) =>
        lspRegistry.setSemanticTokensRefresh(languageId, refresh),
      start: (options) => bridge.lspStart(options),
      stop: (sessionId) => bridge.lspStop(sessionId),
      listSessions: () => bridge.lspListSessions(),
      stopAll: () => bridge.lspStopAll(),
      send: (sessionId, message) => bridge.lspSend(sessionId, message),
      subscribe: (sessionId, handler) => toDisposable(bridge.lspSubscribe(sessionId, handler)),
    },
    debug: {
      start: (config) => bridge.dapStart(config),
      stop: (sessionId) => bridge.dapStop(sessionId),
      sendRequest: async () => null,
      onEvent: (sessionId, handler) =>
        toDisposable(bridge.dapSubscribe(sessionId, (msg) => handler(JSON.parse(msg)))),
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
    configuration: {
      get: (key) => configurationStore.get(key),
      update: (key, value, target) => configurationStore.update(key, value, target ?? 'user'),
      inspect: (key) => configurationStore.inspect(key),
      onDidChangeConfiguration: (listener) =>
        toDisposable(configurationStore.onDidChangeConfiguration(listener)),
    },
    settings: {
      registerSection: (sectionId, component) => {
        store
          .getState()
          .registerSettingsSection(sectionId, wrapExtensionComponent(manifest.id, component))
        return toDisposable(() => store.getState().unregisterSettingsSection(sectionId))
      },
    },
    output: {
      createOutputChannel: (name) => outputChannelService.createChannel(name),
      getOutputChannel: (name) => {
        const id = name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
        return outputChannelService.getChannel(id)
      },
    },
  }

  subscriptions.push(toDisposable(() => unregisterExtensionMessages(manifest.id)))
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
