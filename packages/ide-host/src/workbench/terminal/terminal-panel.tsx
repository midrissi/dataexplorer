import { Terminal as TerminalIcon } from 'lucide-react'
import { useIdeTranslation } from '../../i18n/provider'
import { getIdeHostEnvironment } from '../../services/extension-environment'
import { ResizableHandle } from '../resizable-handle'
import { useWorkbenchStore } from '../workbench-store'
import { TerminalSessionList } from './terminal-session-list'
import { TerminalSplitSurface } from './terminal-split-surface'
import { TERMINAL_PANEL_ID, useTerminalStore } from './terminal-store'
import { TerminalToolbar } from './terminal-toolbar'

export function TerminalPanelView() {
  const { t } = useIdeTranslation()
  const layout = useTerminalStore((s) => s.layout)
  const sessions = useTerminalStore((s) => s.sessions)
  const isDesktop = getIdeHostEnvironment() === 'desktop'
  const hasSessions = sessions.size > 0
  const adjustTerminalSessionListWidth = useWorkbenchStore((s) => s.adjustTerminalSessionListWidth)
  const resetTerminalSessionListWidth = useWorkbenchStore((s) => s.resetTerminalSessionListWidth)

  return (
    <section
      className="flex h-full min-h-0 flex-col bg-background"
      aria-label={t('terminal.title')}
    >
      <TerminalToolbar />
      {!isDesktop ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
          <TerminalIcon className="size-8 text-muted-foreground" aria-hidden />
          <p className="text-muted-foreground text-sm">{t('terminal.desktopOnly')}</p>
        </div>
      ) : !hasSessions || !layout ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
          <TerminalIcon className="size-8 text-muted-foreground" aria-hidden />
          <p className="text-muted-foreground text-sm">{t('terminal.empty')}</p>
          <button
            type="button"
            className="rounded-md border bg-background px-3 py-1.5 text-xs hover:bg-muted"
            onClick={() => void useTerminalStore.getState().spawnSession({})}
          >
            {t('terminal.new')}
          </button>
        </div>
      ) : (
        <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
          <TerminalSplitSurface />
          <ResizableHandle
            axis="horizontal"
            onResize={adjustTerminalSessionListWidth}
            onDoubleClick={resetTerminalSessionListWidth}
            ariaLabel={t('terminal.resizeSessionList')}
          />
          <TerminalSessionList />
        </div>
      )}
    </section>
  )
}

export function registerTerminalPanel(): void {
  const panelViewTitles = new Map(useWorkbenchStore.getState().panelViewTitles)
  panelViewTitles.set(TERMINAL_PANEL_ID, 'Terminal')
  useWorkbenchStore.setState({ panelViewTitles })
}
