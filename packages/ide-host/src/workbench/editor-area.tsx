import { createUri } from '@4d/ide-extension-api'
import { Button } from '@4d/ui'
import { X } from 'lucide-react'
import { useIdeTranslation } from '../i18n/provider'
import { resolveEditorForPath, useWorkbenchStore } from './workbench-store'

export interface EditorAreaProps {
  getDocument: (uri: ReturnType<typeof createUri>) => {
    content: string
    isDirty: boolean
    languageId: string
    version: number
  } | undefined
  onChange: (uri: ReturnType<typeof createUri>, value: string) => void
  onSaveDocument: (uri: ReturnType<typeof createUri>) => void | Promise<void>
}

export function EditorArea({ getDocument, onChange, onSaveDocument }: EditorAreaProps) {
  const { t } = useIdeTranslation()
  const tabs = useWorkbenchStore((s) => s.tabs)
  const activeTabUri = useWorkbenchStore((s) => s.activeTabUri)
  const manifests = useWorkbenchStore((s) => s.manifests)
  const editors = useWorkbenchStore((s) => s.editors)
  const setActiveTab = useWorkbenchStore((s) => s.setActiveTab)
  const closeTab = useWorkbenchStore((s) => s.closeTab)

  const activeTab = tabs.find((tab) => tab.uri.path === activeTabUri) ?? null

  return (
    <main className="flex min-w-0 flex-1 flex-col">
      <div className="flex h-9 shrink-0 overflow-x-auto border-b border-border bg-muted/30">
        {tabs.map((tab) => (
          <div
            key={tab.uri.path}
            className={`group flex h-full max-w-[200px] items-center gap-1 border-r border-border px-2 text-xs ${
              tab.uri.path === activeTabUri ? 'bg-background' : 'bg-transparent'
            }`}
          >
            <button type="button" className="truncate" onClick={() => setActiveTab(tab.uri)}>
              {tab.label}
              {getDocument(tab.uri)?.isDirty ? ' •' : ''}
            </button>
            <button
              type="button"
              className="opacity-0 group-hover:opacity-100"
              aria-label="Close"
              onClick={() => closeTab(tab.uri)}
            >
              <X className="size-3" />
            </button>
          </div>
        ))}
      </div>
      <div className="min-h-0 flex-1">
        {activeTab ? (
          (() => {
            const doc = getDocument(activeTab.uri)
            if (!doc) return null
            const resolved = resolveEditorForPath(activeTab.uri.path, manifests, editors)
            if (!resolved) {
              return (
                <pre className="h-full overflow-auto p-4 font-mono text-sm">{doc.content}</pre>
              )
            }
            const Editor = resolved.component
            return (
              <Editor
                document={{
                  uri: activeTab.uri,
                  languageId: doc.languageId,
                  content: doc.content,
                  isDirty: doc.isDirty,
                  version: doc.version,
                }}
                onChange={(value) => onChange(activeTab.uri, value)}
                onSave={() => void onSaveDocument(activeTab.uri)}
              />
            )
          })()
        ) : (
          <div className="flex h-full items-center justify-center text-muted-foreground">{t('status.ready')}</div>
        )}
      </div>
      {activeTab ? (
        <div className="flex h-8 shrink-0 items-center justify-end border-t border-border px-2">
          <Button type="button" size="sm" variant="secondary" onClick={() => void onSaveDocument(activeTab.uri)}>
            {t('workbench.save')}
          </Button>
        </div>
      ) : null}
    </main>
  )
}
