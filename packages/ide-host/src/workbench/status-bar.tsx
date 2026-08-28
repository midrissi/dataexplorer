import { useIdeTranslation } from '../i18n/provider'
import { useWorkbenchStore } from './workbench-store'

export function StatusBar() {
  const { t } = useIdeTranslation()
  const statusItems = useWorkbenchStore((s) => s.statusItems)
  const project = useWorkbenchStore((s) => s.project)

  return (
    <footer className="flex h-6 shrink-0 items-center justify-between border-t border-border bg-sidebar px-2 text-[11px] text-muted-foreground">
      <span>{project ? project.name : t('status.ready')}</span>
      <div className="flex gap-3">
        {[...statusItems.entries()].map(([id, text]) => (
          <span key={id}>{text}</span>
        ))}
      </div>
    </footer>
  )
}
