import type { StatusBarItem } from '@4d/ide-extension-api'
import { Button, cn } from '@4d/ui'
import { Command, PanelBottom } from 'lucide-react'
import { type ComponentType, useMemo } from 'react'
import { useIdeTranslation } from '../i18n/provider'
import { AppearanceControls } from './appearance-controls'
import { useWorkbenchStore } from './workbench-store'

export interface StatusBarProps {
  onOpenPalette: () => void
  /** App package version shown in the status-bar center (e.g. `0.1.0`). */
  appVersion?: string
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

function appVersionLabel(version: string | undefined): string {
  const trimmed = version?.trim()
  return trimmed ? `v${trimmed}` : 'v?'
}

type StatusEntry =
  | {
      kind: 'text'
      id: string
      alignment: 'left' | 'right'
      priority: number
      item: StatusBarItem
    }
  | {
      kind: 'component'
      id: string
      alignment: 'left' | 'right'
      priority: number
      component: ComponentType
    }

export function StatusBar({ onOpenPalette, appVersion }: StatusBarProps) {
  const { t } = useIdeTranslation()
  const statusItems = useWorkbenchStore((s) => s.statusItems)
  const statusBarComponents = useWorkbenchStore((s) => s.statusBarComponents)
  const panelVisible = useWorkbenchStore((s) => s.panelVisible)
  const togglePanel = useWorkbenchStore((s) => s.togglePanel)
  const executeCommand = useWorkbenchStore((s) => s.executeCommand)

  const { leftEntries, rightEntries } = useMemo(() => {
    const entries = new Map<string, StatusEntry>()

    for (const item of statusItems.values()) {
      entries.set(item.id, {
        kind: 'text',
        id: item.id,
        alignment: item.alignment,
        priority: item.priority,
        item,
      })
    }
    for (const slot of statusBarComponents.values()) {
      entries.set(slot.id, {
        kind: 'component',
        id: slot.id,
        alignment: slot.alignment,
        priority: slot.priority,
        component: slot.component,
      })
    }

    const list = [...entries.values()]
    const byPriority = (a: StatusEntry, b: StatusEntry) => b.priority - a.priority
    return {
      leftEntries: list.filter((entry) => entry.alignment === 'left').sort(byPriority),
      rightEntries: list.filter((entry) => entry.alignment === 'right').sort(byPriority),
    }
  }, [statusItems, statusBarComponents])

  const renderEntry = (entry: StatusEntry) => {
    if (entry.kind === 'component') {
      const Component = entry.component
      return <Component key={entry.id} />
    }
    const item = entry.item
    const className = cn(
      'truncate',
      severityClass(item.severity),
      item.command && 'cursor-pointer rounded px-1 hover:bg-muted hover:text-foreground'
    )
    if (item.command) {
      return (
        <button
          key={item.id}
          type="button"
          className={className}
          title={item.tooltip ?? item.text}
          onClick={() => {
            const command = item.command
            if (command) void executeCommand(command)
          }}
        >
          {item.text}
        </button>
      )
    }
    return (
      <span key={item.id} className={className} title={item.tooltip ?? item.text}>
        {item.text}
      </span>
    )
  }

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
        {leftEntries.map(renderEntry)}
      </div>

      <span className="px-3 text-center tabular-nums">{appVersionLabel(appVersion)}</span>

      <div className="flex items-center justify-end gap-1">
        {rightEntries.map(renderEntry)}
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
