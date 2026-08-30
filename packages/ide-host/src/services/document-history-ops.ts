import type { DocumentChangeOptions } from '@4d/ide-extension-api'
import { documentHistoryManager } from '../lib/document-history'
import { viewStateKey } from '../lib/editor-groups'
import { useWorkbenchStore } from '../workbench/workbench-store'
import { findEditorContribution, resolveEditor } from './editor-registry'

/** Whether the active tab's resolved editor opted into document history. */
export function activeEditorHasDocumentHistory(): boolean {
  const state = useWorkbenchStore.getState()
  const path = state.activeTabUri
  if (!path) return false
  const group = state.editorGroups.find((g) => g.id === state.activeGroupId)
  const tab = group?.tabs.find((t) => t.uri.path === path)
  if (!tab) return false

  const resolved = resolveEditor({
    path,
    languageId: tab.languageId,
    editorId: tab.editorId,
    projectDir: state.project?.projectDir ?? null,
    manifests: state.manifests,
    editors: state.editors,
  })
  if (!resolved) return false

  const contribution = findEditorContribution(resolved.editorId, state.manifests)
  return contribution?.documentHistory === true
}

/** Whether a specific editor contribution id opted into document history. */
export function editorContributionHasDocumentHistory(editorId: string): boolean {
  const contribution = findEditorContribution(editorId, useWorkbenchStore.getState().manifests)
  return contribution?.documentHistory === true
}

/** View-state key for the focused group + path. */
export function activeViewStateKey(path: string): string | null {
  const state = useWorkbenchStore.getState()
  const groupId = state.activeGroupId
  if (!groupId) return null
  return viewStateKey(groupId, path)
}

export function recordDocumentEdit(
  path: string,
  before: string,
  after: string,
  options?: DocumentChangeOptions
): void {
  if (documentHistoryManager.isApplying()) return
  if (!activeEditorHasDocumentHistory()) return

  const key = activeViewStateKey(path)
  const viewState = key ? useWorkbenchStore.getState().editorViewStates[key] : undefined
  documentHistoryManager.push(path, before, after, {
    coalesce: options?.coalesce,
    viewState,
  })
}

export type DocumentRestoreResult = {
  path: string
  content: string
  viewState: unknown
  viewStateKey: string | null
}

/**
 * Undo the active document. `getContent` supplies the current buffer.
 * Returns null when there is nothing to undo or the editor has no history.
 */
export function undoActiveDocument(
  getContent: (path: string) => string | undefined
): DocumentRestoreResult | null {
  if (!activeEditorHasDocumentHistory()) return null
  const path = useWorkbenchStore.getState().activeTabUri
  if (!path) return null
  const current = getContent(path)
  if (current === undefined) return null
  const result = documentHistoryManager.undo(path, current)
  if (!result) return null
  return {
    path,
    content: result.content,
    viewState: result.viewState,
    viewStateKey: activeViewStateKey(path),
  }
}

export function redoActiveDocument(
  getContent: (path: string) => string | undefined
): DocumentRestoreResult | null {
  if (!activeEditorHasDocumentHistory()) return null
  const path = useWorkbenchStore.getState().activeTabUri
  if (!path) return null
  const current = getContent(path)
  if (current === undefined) return null
  const result = documentHistoryManager.redo(path, current)
  if (!result) return null
  return {
    path,
    content: result.content,
    viewState: result.viewState,
    viewStateKey: activeViewStateKey(path),
  }
}

/** Drop history when a path is no longer open in any editor group. */
export function clearHistoryIfNoLongerOpen(path: string): void {
  const state = useWorkbenchStore.getState()
  const stillOpen = state.editorGroups.some((group) =>
    group.tabs.some((tab) => tab.uri.path === path)
  )
  if (!stillOpen) documentHistoryManager.clear(path)
}
