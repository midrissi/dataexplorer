import { Button } from '@4d/ui'
import { Command, PanelBottom } from 'lucide-react'
import { useIdeTranslation } from '../i18n/provider'
import { AppearanceControls } from './appearance-controls'
import { useWorkbenchStore } from './workbench-store'

export interface StatusBarProps {
  onOpenPalette: () => void
}

export function StatusBar({ onOpenPalette }: StatusBarProps) {
  const { t } = useIdeTranslation()
  const statusItems = useWorkbenchStore((s) => s.statusItems)
  const project = useWorkbenchStore((s) => s.project)
  const panelVisible = useWorkbenchStore((s) => s.panelVisible)
  const togglePanel = useWorkbenchStore((s) => s.togglePanel)

  const leftItems = [...statusItems.entries()].filter(([id]) => !id.startsWith('right.'))
  const rightItems = [...statusItems.entries()].filter(([id]) => id.startsWith('right.'))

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
        {leftItems.map(([id, text]) => (
          <span key={id} className="truncate">
            {text}
          </span>
        ))}
      </div>

      <span className="px-3 text-center">{t('status.version')}</span>

      <div className="flex items-center justify-end gap-1">
        {rightItems.map(([id, text]) => (
          <span key={id} className="truncate">
            {text}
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
