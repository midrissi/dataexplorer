import { Button } from '@4d/ui'
import { FolderOpen, Terminal } from 'lucide-react'
import { ActivityBar } from './activity-bar'
import { EditorArea, type EditorAreaProps } from './editor-area'
import { PanelArea } from './panel-area'
import { SidebarArea } from './sidebar-area'
import { StatusBar } from './status-bar'
import { useIdeTranslation } from '../i18n/provider'
import { useWorkbenchStore } from './workbench-store'

export interface IdeWorkbenchProps extends EditorAreaProps {
  onOpenProject: () => void
  onSaveAll: () => void
}

export function IdeWorkbench({ onOpenProject, onSaveAll, getDocument, onChange, onSaveDocument }: IdeWorkbenchProps) {
  const { t } = useIdeTranslation()
  const project = useWorkbenchStore((s) => s.project)

  if (!project) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4 bg-background text-foreground">
        <h1 className="text-2xl font-semibold">{t('app.title')}</h1>
        <p className="text-muted-foreground">{t('app.noProject')}</p>
        <Button type="button" onClick={onOpenProject}>
          <FolderOpen className="mr-2 size-4" />
          {t('app.openProject')}
        </Button>
      </div>
    )
  }

  return (
    <div className="flex h-screen flex-col bg-background text-foreground">
      <header className="flex h-10 shrink-0 items-center gap-2 border-b border-border px-3">
        <Button type="button" variant="ghost" size="sm" onClick={onOpenProject}>
          <FolderOpen className="size-4" />
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onSaveAll}>
          {t('workbench.saveAll')}
        </Button>
        <span className="ml-2 truncate text-sm text-muted-foreground">{project.name}</span>
      </header>
      <div className="flex min-h-0 flex-1">
        <ActivityBar />
        <SidebarArea />
        <EditorArea getDocument={getDocument} onChange={onChange} onSaveDocument={onSaveDocument} />
      </div>
      <PanelArea />
      <StatusBar />
      <ToastBridge />
    </div>
  )
}

function ToastBridge() {
  const toast = useWorkbenchStore((s) => s.toast)
  const setToast = useWorkbenchStore((s) => s.setToast)
  if (!toast) return null
  return (
    <div
      role="alert"
      className={`fixed bottom-12 right-4 rounded-md border px-3 py-2 text-sm shadow-md ${
        toast.type === 'error' ? 'border-destructive text-destructive' : 'border-border'
      }`}
    >
      {toast.message}
      <button type="button" className="ml-3 underline" onClick={() => setToast(null)}>
        ×
      </button>
    </div>
  )
}

export function EmptyPanelHint() {
  const { t } = useIdeTranslation()
  return (
    <div className="flex h-full items-center justify-center text-muted-foreground">
      <Terminal className="mr-2 size-4" />
      {t('status.ready')}
    </div>
  )
}
