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
  const sessionListWidth = useWorkbenchStore((s) => s.terminalSessionListWidth)
  const adjustTerminalSessionListWidth = useWorkbenchStore((s) => s.adjustTerminalSessionListWidth)
  const resetTerminalSessionListWidth = useWorkbenchStore((s) => s.resetTerminalSessionListWidth)

  const sessionColumn = isDesktop ? (
    <>
      <ResizableHandle
        axis="horizontal"
        onResize={adjustTerminalSessionListWidth}
        onDoubleClick={resetTerminalSessionListWidth}
        ariaLabel={t('terminal.resizeSessionList')}
      />
      <div className="bg-muted flex min-h-0 shrink-0 flex-col" style={{ width: sessionListWidth }}>
        <TerminalToolbar />
        <TerminalSessionList />
      </div>
    </>
  ) : null

  return (
    <section
      className="bg-background flex h-full min-h-0 flex-col"
      aria-label={t('terminal.title')}
    >
      {!isDesktop ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
          <TerminalIcon className="text-muted-foreground size-8" aria-hidden />
          <p className="text-muted-foreground text-sm">{t('terminal.desktopOnly')}</p>
        </div>
      ) : !hasSessions || !layout ? (
        <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
          <div className="flex min-h-0 min-w-0 flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
            <TerminalIcon className="text-muted-foreground size-8" aria-hidden />
            <p className="text-muted-foreground text-sm">{t('terminal.empty')}</p>
            <button
              type="button"
              className="bg-background hover:bg-muted rounded-md border px-3 py-1.5 text-xs"
              onClick={() => void useTerminalStore.getState().spawnSession({})}
            >
              {t('terminal.new')}
            </button>
          </div>
          {sessionColumn}
        </div>
      ) : (
        <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
          <TerminalSplitSurface />
          {sessionColumn}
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
