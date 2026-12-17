import type { createUri, DocumentChangeOptions, EditorHistory } from '@4d/ide-extension-api'
import { useEffect } from 'react'
import { useDocumentHistory } from '../hooks/use-synced-editor-view-state'
import { documentHistoryManager } from '../lib/document-history'
import { viewStateKey } from '../lib/editor-groups'
import type { LspRegistry } from '../services/lsp-registry'
import { EditorDeletedBanner } from './editor-deleted-banner'
import { EditorWelcome } from './editor-welcome'
import { resolveEditorForPath, useWorkbenchStore } from './workbench-store'

export interface EditorAreaProps {
  groupId?: string
  getDocument: (uri: ReturnType<typeof createUri>) =>
    | {
        content: string
        isDirty: boolean
        languageId: string
        version: number
        deletedFromDisk?: boolean
      }
    | undefined
  documentsRevision?: number
  ensureDocumentOpen?: (uri: ReturnType<typeof createUri>) => void | Promise<void>
  lspRegistry?: LspRegistry
  onChange: (
    uri: ReturnType<typeof createUri>,
    value: string,
    options?: DocumentChangeOptions
  ) => void
  onSaveDocument: (uri: ReturnType<typeof createUri>) => void | Promise<void>
}

export function EditorArea({
  groupId,
  getDocument,
  documentsRevision,
  ensureDocumentOpen,
  lspRegistry,
  onChange,
  onSaveDocument,
}: EditorAreaProps) {
  const activeGroupId = useWorkbenchStore((s) => s.activeGroupId)
  const resolvedGroupId = groupId ?? activeGroupId
  const group = useWorkbenchStore((s) => s.editorGroups.find((g) => g.id === resolvedGroupId))
  const project = useWorkbenchStore((s) => s.project)
  const manifests = useWorkbenchStore((s) => s.manifests)
  const editors = useWorkbenchStore((s) => s.editors)
  const editorViewStates = useWorkbenchStore((s) => s.editorViewStates)
  const setEditorViewState = useWorkbenchStore((s) => s.setEditorViewState)

  const activeTab = group?.tabs.find((tab) => tab.uri.path === group.activeTabUri) ?? null
  const isFocusedGroup = resolvedGroupId === activeGroupId

  // Subscribe so custom editors re-read getDocument after content updates.
  void documentsRevision

  useEffect(() => {
    if (!activeTab || !isFocusedGroup) return
    const doc = getDocument(activeTab.uri)
    if (!doc) {
      void ensureDocumentOpen?.(activeTab.uri)
      return
    }
    void lspRegistry?.notifyActiveEditor({
      uri: activeTab.uri,
      languageId: doc.languageId,
      content: doc.content,
      isDirty: doc.isDirty,
      version: doc.version,
    })
  }, [activeTab, getDocument, ensureDocumentOpen, lspRegistry, isFocusedGroup])

  useEffect(() => {
    if (isFocusedGroup) {
      documentHistoryManager.setActivePath(activeTab?.uri.path ?? null)
    }
  }, [isFocusedGroup, activeTab?.uri.path])

  const stateKey = activeTab ? viewStateKey(resolvedGroupId, activeTab.uri.path) : null
  const history = useDocumentHistory(activeTab && isFocusedGroup ? activeTab.uri.path : null)

  return (
    <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <div className="relative min-h-0 flex-1 overflow-hidden">
        {activeTab ? (
          (() => {
            const doc = getDocument(activeTab.uri)
            if (!doc) {
              return (
                <div className="text-muted-foreground flex h-full items-center justify-center text-sm">
                  Loading editor…
                </div>
              )
            }
            const resolved = resolveEditorForPath(
              activeTab.uri.path,
              doc.languageId,
              manifests,
              editors,
              {
                editorId: activeTab.editorId,
                projectDir: project?.projectDir ?? null,
              }
            )
            if (!resolved) {
              return (
                <div className="absolute inset-0 flex min-h-0 flex-col">
                  {doc.deletedFromDisk ? (
                    <EditorDeletedBanner onSave={() => onSaveDocument(activeTab.uri)} />
                  ) : null}
                  <pre className="min-h-0 flex-1 overflow-auto p-4 font-mono text-sm">
                    {doc.content}
                  </pre>
                </div>
              )
            }
            const Editor = resolved.component
            const paneHistory: EditorHistory | undefined = resolved.documentHistory
              ? history
              : undefined
            return (
              <div className="absolute inset-0 flex min-h-0 flex-col">
                {doc.deletedFromDisk ? (
                  <EditorDeletedBanner onSave={() => onSaveDocument(activeTab.uri)} />
                ) : null}
                <Editor
                  key={`${resolvedGroupId}:${activeTab.uri.path}:${resolved.editorId}:${doc.languageId}`}
                  document={{
                    uri: activeTab.uri,
                    languageId: doc.languageId,
                    content: doc.content,
                    isDirty: doc.isDirty,
                    version: doc.version,
                    deletedFromDisk: doc.deletedFromDisk,
                  }}
                  groupId={resolvedGroupId}
                  history={paneHistory}
                  onChange={(value, options) => onChange(activeTab.uri, value, options)}
                  onSave={() => void onSaveDocument(activeTab.uri)}
                  viewState={stateKey ? editorViewStates[stateKey] : undefined}
                  onViewStateChange={(state) => {
                    if (stateKey) setEditorViewState(stateKey, state)
                  }}
                />
              </div>
            )
          })()
        ) : (
          <EditorWelcome />
        )}
      </div>
    </main>
  )
}
