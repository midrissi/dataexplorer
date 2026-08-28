import type { createUri } from '@4d/ide-extension-api'
import { Button } from '@4d/ui'
import { useEffect } from 'react'
import { useIdeTranslation } from '../i18n/provider'
import { viewStateKey } from '../lib/editor-groups'
import type { LspRegistry } from '../services/lsp-registry'
import { resolveEditorForPath, useWorkbenchStore } from './workbench-store'

export interface EditorAreaProps {
  groupId?: string
  getDocument: (uri: ReturnType<typeof createUri>) =>
    | {
        content: string
        isDirty: boolean
        languageId: string
        version: number
      }
    | undefined
  documentsRevision?: number
  ensureDocumentOpen?: (uri: ReturnType<typeof createUri>) => void | Promise<void>
  lspRegistry?: LspRegistry
  onChange: (uri: ReturnType<typeof createUri>, value: string) => void
  onSaveDocument: (uri: ReturnType<typeof createUri>) => void | Promise<void>
}

export function EditorArea({
  groupId,
  getDocument,
  documentsRevision: _documentsRevision,
  ensureDocumentOpen,
  lspRegistry,
  onChange,
  onSaveDocument,
}: EditorAreaProps) {
  const { t } = useIdeTranslation()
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

  const stateKey = activeTab ? viewStateKey(resolvedGroupId, activeTab.uri.path) : null

  return (
    <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <div className="min-h-0 flex-1 overflow-hidden">
        {activeTab ? (
          (() => {
            const doc = getDocument(activeTab.uri)
            if (!doc) {
              return (
                <div className="flex h-full items-center justify-center text-muted-foreground text-sm">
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
              return <pre className="h-full overflow-auto p-4 font-mono text-sm">{doc.content}</pre>
            }
            const Editor = resolved.component
            return (
              <Editor
                key={`${resolvedGroupId}:${activeTab.uri.path}:${resolved.editorId}:${doc.languageId}`}
                document={{
                  uri: activeTab.uri,
                  languageId: doc.languageId,
                  content: doc.content,
                  isDirty: doc.isDirty,
                  version: doc.version,
                }}
                groupId={resolvedGroupId}
                onChange={(value) => onChange(activeTab.uri, value)}
                onSave={() => void onSaveDocument(activeTab.uri)}
                viewState={stateKey ? editorViewStates[stateKey] : undefined}
                onViewStateChange={(state) => {
                  if (stateKey) setEditorViewState(stateKey, state)
                }}
              />
            )
          })()
        ) : (
          <div className="flex h-full items-center justify-center text-muted-foreground">
            {t('status.ready')}
          </div>
        )}
      </div>
      {activeTab && isFocusedGroup ? (
        <div className="flex h-8 shrink-0 items-center justify-end border-border border-t px-2">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => void onSaveDocument(activeTab.uri)}
          >
            {t('workbench.save')}
          </Button>
        </div>
      ) : null}
    </main>
  )
}
