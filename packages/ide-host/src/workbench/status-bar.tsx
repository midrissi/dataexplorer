import { Button, cn } from '@4d/ui'
import { Command, PanelBottom } from 'lucide-react'
import { useMemo } from 'react'
import { useIdeTranslation } from '../i18n/provider'
import { AppearanceControls } from './appearance-controls'
import { useWorkbenchStore } from './workbench-store'

export interface StatusBarProps {
  onOpenPalette: () => void
}

function severityClass(severity: string | undefined): string {
  switch (severity) {
    case 'warning':
      return 'text-amber-600 dark:text-amber-400'
    case 'error':
      return 'text-destructive'
    case 'info':
      return 'text-sky-600 dark:text-sky-400'
    default:
      return ''
  }
}

export function StatusBar({ onOpenPalette }: StatusBarProps) {
  const { t } = useIdeTranslation()
  const statusItems = useWorkbenchStore((s) => s.statusItems)
  const project = useWorkbenchStore((s) => s.project)
  const panelVisible = useWorkbenchStore((s) => s.panelVisible)
  const togglePanel = useWorkbenchStore((s) => s.togglePanel)

  const { leftItems, rightItems } = useMemo(() => {
    const items = [...statusItems.values()]
    const byPriority = (a: (typeof items)[number], b: (typeof items)[number]) =>
      b.priority - a.priority
    const left = items.filter((item) => item.alignment === 'left').sort(byPriority)
    const right = items.filter((item) => item.alignment === 'right').sort(byPriority)
    return { leftItems: left, rightItems: right }
  }, [statusItems])

  return (
    <footer className="grid h-8 shrink-0 grid-cols-[1fr_auto_1fr] items-center border-border border-t bg-muted/30 px-2 text-[11px] text-muted-foreground">
      <div className="flex min-w-0 items-center gap-2">
        <Button
          type="button"
          variant={panelVisible ? 'secondary' : 'ghost'}
          size="sm"
          className="h-6 gap-1 px-1.5 text-[11px]"
          onClick={togglePanel}
          aria-label={t('workbench.togglePanel')}
        >
          <PanelBottom className="size-3" />
        </Button>
        <span className="truncate">{project ? project.name : t('status.ready')}</span>
        {leftItems.map((item) => (
          <span
            key={item.id}
            className={cn('truncate', severityClass(item.severity))}
            title={item.tooltip ?? item.text}
          >
            {item.text}
          </span>
        ))}
      </div>

      <span className="px-3 text-center">{t('status.version')}</span>

      <div className="flex items-center justify-end gap-1">
        {rightItems.map((item) => (
          <span
            key={item.id}
            className={cn('truncate', severityClass(item.severity))}
            title={item.tooltip ?? item.text}
          >
            {item.text}
          </span>
        ))}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-6 w-6"
          onClick={onOpenPalette}
          aria-label={t('workbench.commandPalette')}
        >
          <Command className="size-3" />
        </Button>
        <AppearanceControls />
      </div>
    </footer>
  )
}
