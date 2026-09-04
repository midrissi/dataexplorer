import type {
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
import { useTerminalStore } from '../workbench/terminal'
import type { WorkbenchStore } from '../workbench/workbench-store'
import { aiPackRegistry } from './ai-pack-registry'
import { configurationStore } from './configuration-store'
import type { IdeServices } from './create-ide-services'
import { diagnosticRegistry } from './diagnostic-registry'
import { reconcileOpenDocumentsWithDisk } from './document-disk-reconcile'
import {
  registerExtensionMessages,
  translateExtensionMessage,
  unregisterExtensionMessages,
} from './extension-i18n'
import { joinExtensionPath } from './extension-install-path'
import { fileDecorationRegistry } from './file-decoration-registry'
import { fileValidationRegistry } from './file-validation-registry'
import type { LspRegistry } from './lsp-registry'
import type { NativeBridge } from './native-bridge'
import { outputChannelService } from './output-channel-service'
import { scmCommitMessageRegistry } from './scm-commit-message-registry'
import { reloadCleanSettingsJsonDocument } from './sync-settings-json-documents'

export function createExtensionContext(
  services: IdeServices,
  bridge: NativeBridge,
  manifest: ExtensionManifest,
  store: WorkbenchStore,
  lspRegistry: LspRegistry,
  extensionPath = ''
): ExtensionContext {
  const { projectManager, documentManager, workspace } = services

  if (manifest.messages) {
    registerExtensionMessages(manifest.id, manifest.messages)
  }

  const executableById = new Map(
    (manifest.contributes.executables ?? []).map((entry) => [entry.id, entry.path] as const)
  )

  const resolveProgram = (program: string): string => {
    const byId = executableById.get(program)
    if (byId) {
      if (!extensionPath) throw new Error(`Extension install path unknown for ${manifest.id}`)
      return joinExtensionPath(extensionPath, byId)
    }
    if (program.includes('/') || program.includes('\\')) {
      if (program.startsWith('/') || /^[A-Za-z]:[\\/]/.test(program)) return program
      if (!extensionPath) throw new Error(`Extension install path unknown for ${manifest.id}`)
      return joinExtensionPath(extensionPath, program)
    }
    return program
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

  aiPackRegistry.registerManifest(manifest, extensionPath)
  subscriptions.push(
    toDisposable(() => {
      aiPackRegistry.unregisterExtension(manifest.id)
    })
  )

  const ctx: ExtensionContext = {
    subscriptions,
    extensionPath,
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
        if (options?.content === undefined) {
          const reloaded = await reloadCleanSettingsJsonDocument(documentManager, uri)
          if (reloaded) emitDoc(reloaded)
        }
        const doc = await documentManager.open(uri, {
          languageId: options?.languageId,
          content: options?.content,
        })
        await lspRegistry.didOpen(doc)
        store.getState().openTab(uri, doc.languageId, options)
        documentManager.setActive(uri)
      },
      reopenEditor: async (uri, options?) => {
        if (options?.content === undefined) {
          const reloaded = await reloadCleanSettingsJsonDocument(documentManager, uri)
          if (reloaded) emitDoc(reloaded)
        }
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
      run: (options) =>
        bridge.runProcess({
          ...options,
          program: resolveProgram(options.program),
          allowedRoot: extensionPath || undefined,
        }),
      spawn: async (options) => {
        if (!bridge.spawnProcess) {
          throw new Error('Spawning processes requires desktop 4D Code')
        }
        const program = resolveProgram(options.program)
        const cwd = options.cwd ?? projectManager.getInfo()?.rootPath ?? extensionPath
        if (!cwd) throw new Error('No working directory for process spawn')
        const { sessionId } = await bridge.spawnProcess({
          program,
          args: options.args,
          cwd,
          allowedRoot: extensionPath || undefined,
          env: options.env,
        })
        const exitListeners = new Set<(event: { exitCode: number }) => void>()
        const unsubExit = bridge.subscribeProcessExit?.((event) => {
          if (event.sessionId !== sessionId) return
          for (const listener of exitListeners) listener({ exitCode: event.exitCode })
        })
        return {
          id: sessionId,
          kill: async () => {
            unsubExit?.()
            await bridge.killProcess?.(sessionId)
          },
          onExit: (listener) => {
            exitListeners.add(listener)
            return toDisposable(() => exitListeners.delete(listener))
          },
        }
      },
      resolveExecutable: (id) => {
        const rel = executableById.get(id)
        if (!rel || !extensionPath) return null
        try {
          return joinExtensionPath(extensionPath, rel)
        } catch {
          return null
        }
      },
    },
    scm: {
      registerCommitMessageProvider: (id, provider) => {
        const contribution = (manifest.contributes.scm?.commitMessage ?? []).find(
          (entry) => entry.id === id
        )
        const title = contribution?.title
          ? translateExtensionMessage(manifest.id, contribution.title)
          : id
        const priority = contribution?.priority ?? 0
        return scmCommitMessageRegistry.register(manifest.id, id, title, priority, provider)
      },
    },
    ai: {
      listPacks: () => aiPackRegistry.listPacks(),
      contributePack: (pack) => {
        const disposable = aiPackRegistry.contributePack(manifest.id, pack)
        subscriptions.push(disposable)
        return disposable
      },
      resolvePackRootsForSidecar: () => aiPackRegistry.resolvePackRootsForSidecar(bridge),
    },
    fileValidation: {
      registerProvider: (provider) => {
        const disposable = fileValidationRegistry.register(manifest.id, provider)
        subscriptions.push(disposable)
        return disposable
      },
      validateFiles: (requests) => fileValidationRegistry.validateFiles(requests),
    },
    diagnostics: {
      createCollection: (name) => {
        const collection = diagnosticRegistry.createCollection(`${manifest.id}:${name}`)
        subscriptions.push(collection)
        return collection
      },
      getAll: () => diagnosticRegistry.getAll(),
      getForUri: (uri) => diagnosticRegistry.getForUri(uri),
      onDidChangeDiagnostics: (listener) => diagnosticRegistry.onDidChangeDiagnostics(listener),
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
        if (options?.content === undefined) {
          const reloaded = await reloadCleanSettingsJsonDocument(documentManager, uri)
          if (reloaded) emitDoc(reloaded)
        }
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
    terminal: {
      createTerminal: (options) => useTerminalStore.getState().createTerminalApi(options),
      getActiveTerminal: () => useTerminalStore.getState().getActiveTerminalApi(),
      getTerminals: () => useTerminalStore.getState().getTerminalsApi(),
      onDidOpenTerminal: (listener) => useTerminalStore.getState().onDidOpenTerminal(listener),
      onDidCloseTerminal: (listener) => useTerminalStore.getState().onDidCloseTerminal(listener),
      registerProfileProvider: (profileId, provider) =>
        useTerminalStore.getState().registerProfileProvider(profileId, provider),
    },
  }

  subscriptions.push(toDisposable(() => unregisterExtensionMessages(manifest.id)))
  return ctx
}
