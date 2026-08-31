import type { Uri } from '@4d/ide-extension-api'
import type { DocumentManager } from '@4d/ide-project'
import { documentHistoryManager } from '../lib/document-history'
import { viewStateKey } from '../lib/editor-groups'
import { SETTINGS_TAB_PATH, settingsJsonCommandForScope } from '../workbench/settings-tab'
import type { WorkbenchStore } from '../workbench/workbench-store'
import {
  associationPatternForPath,
  resolveConfiguredLanguageId,
  upsertFileAssociation,
} from './language-bindings'
import type { LspRegistry } from './lsp-registry'

type DocumentChangeEmitter = (event: { uri: Uri; content: string; isDirty: boolean }) => void

/** Switch the tab editor without going through executeCommand (survives a missing command). */
export function switchTabEditor(store: WorkbenchStore, uri: Uri, editorId: string | null): void {
  if (uri.path === SETTINGS_TAB_PATH && editorId === 'workbench.text') {
    const state = store.getState()
    const vs = state.editorViewStates[viewStateKey(state.activeGroupId, uri.path)] as
      | { scope?: string }
      | undefined
    void state.executeCommand(settingsJsonCommandForScope(vs?.scope))
    return
  }
  store.getState().setTabEditor(uri, editorId)
}

/**
 * Custom editors (Settings UI, structure, …) may leave the buffer behind disk.
 * Re-read clean files when switching to the text editor so Monaco shows current content.
 */
export async function reloadCleanDocumentForTextEditor(
  documentManager: DocumentManager,
  uri: Uri
): Promise<{ content: string; isDirty: boolean } | undefined> {
  const reloaded = await documentManager.reloadFromDisk(uri)
  if (!reloaded) return undefined
  documentHistoryManager.clear(uri.path)
  return { content: reloaded.content, isDirty: reloaded.isDirty }
}

export function registerWorkbenchDocumentCommands(options: {
  store: WorkbenchStore
  documentManager: DocumentManager
  lspRegistry: LspRegistry
  emitDocumentChange: DocumentChangeEmitter
}): () => void {
  const { store, documentManager, lspRegistry, emitDocumentChange } = options

  const setTabEditor = (uri: Uri, editorId: string | null) => {
    switchTabEditor(store, uri, editorId)
    // Re-resolve language when switching editors so text mode gets JSON (etc.)
    // highlighting for associated extensions without requiring a full reload.
    if (editorId === 'workbench.text' || editorId == null) {
      const languageId = resolveConfiguredLanguageId(uri.path)
      void setTabLanguage(uri, languageId)
      void reloadCleanDocumentForTextEditor(documentManager, uri).then((reloaded) => {
        if (!reloaded) return
        emitDocumentChange({ uri, content: reloaded.content, isDirty: reloaded.isDirty })
      })
    }
  }

  const setTabLanguage = async (uri: Uri, languageId: string) => {
    const doc = documentManager.get(uri)
    if (!doc || doc.languageId === languageId) {
      store.getState().updateTabLanguage(uri, languageId)
      return
    }

    documentManager.setLanguageId(uri, languageId)
    const updated = documentManager.get(uri)
    if (updated) {
      await lspRegistry.didOpen(updated)
      store.getState().updateTabLanguage(uri, languageId)
      emitDocumentChange({ uri, content: updated.content, isDirty: updated.isDirty })
    }
  }

  const onSetTabEditor = (...args: unknown[]) => {
    const [uri, editorId] = args as [Uri, string | null]
    setTabEditor(uri, editorId)
  }
  const onSetTabLanguage = async (...args: unknown[]) => {
    const [uri, languageId] = args as [Uri, string]
    await setTabLanguage(uri, languageId)
  }
  const onAutoDetectLanguage = async (...args: unknown[]) => {
    const [uri] = args as [Uri]
    const languageId = resolveConfiguredLanguageId(uri.path)
    await setTabLanguage(uri, languageId)
  }
  const onConfigureFileAssociation = async (...args: unknown[]) => {
    const [uri, languageId] = args as [Uri, string]
    const pattern = associationPatternForPath(uri.path)
    if (pattern) await upsertFileAssociation(pattern, languageId)
    await setTabLanguage(uri, languageId)
  }

  store.getState().registerCommand('workbench.setTabEditor', onSetTabEditor)
  store.getState().registerCommand('workbench.setTabLanguage', onSetTabLanguage)
  store.getState().registerCommand('workbench.autoDetectLanguage', onAutoDetectLanguage)
  store.getState().registerCommand('workbench.configureFileAssociation', onConfigureFileAssociation)

  return () => {
    const handlers = store.getState().commandHandlers
    if (handlers.get('workbench.setTabEditor') === onSetTabEditor) {
      store.getState().unregisterCommand('workbench.setTabEditor')
    }
    if (handlers.get('workbench.setTabLanguage') === onSetTabLanguage) {
      store.getState().unregisterCommand('workbench.setTabLanguage')
    }
    if (handlers.get('workbench.autoDetectLanguage') === onAutoDetectLanguage) {
      store.getState().unregisterCommand('workbench.autoDetectLanguage')
    }
    if (handlers.get('workbench.configureFileAssociation') === onConfigureFileAssociation) {
      store.getState().unregisterCommand('workbench.configureFileAssociation')
    }
  }
}
