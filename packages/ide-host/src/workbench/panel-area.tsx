import type { ViewPaneProps } from '@4d/ide-extension-api'
import { Button, cn, Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@4d/ui'
import { X } from 'lucide-react'
import { type ComponentType, useRef } from 'react'
import { translateOr } from '../i18n/messages'
import { useIdeTranslation } from '../i18n/provider'
import { resolveContributionLabel } from '../services/extension-i18n'
import { OutputPanelView } from './output-panel'
import { PROBLEMS_PANEL_ID, ProblemsPanelView, useProblemsBadge } from './problems-panel'
import { TERMINAL_PANEL_ID, TerminalPanelView } from './terminal'
import { useWorkbenchStore } from './workbench-store'

const OUTPUT_PANEL_ID = 'workbench.output'

const PANEL_TITLE_KEYS: Record<string, string> = {
  'workbench.output': 'output.title',
  [PROBLEMS_PANEL_ID]: 'workbench.problems',
  [TERMINAL_PANEL_ID]: 'terminal.title',
  '4d.debug': 'workbench.debug',
  '4d.git.history': 'workbench.gitHistory',
}

export function PanelArea() {
  const { t } = useIdeTranslation()
  const manifests = useWorkbenchStore((s) => s.manifests)
  const activePanel = useWorkbenchStore((s) => s.activePanel)
  const panelViews = useWorkbenchStore((s) => s.panelViews)
  const panelViewTitles = useWorkbenchStore((s) => s.panelViewTitles)
  const panelVisible = useWorkbenchStore((s) => s.panelVisible)
  const setActivePanel = useWorkbenchStore((s) => s.setActivePanel)
  const setPanelVisible = useWorkbenchStore((s) => s.setPanelVisible)
  const panelHeight = useWorkbenchStore((s) => s.panelHeight)
  const project = useWorkbenchStore((s) => s.project)
  const problemsBadge = useProblemsBadge()
  // Mount on first visit, then CSS-hide. Unmounting Git History resets `loaded`
  // and re-runs `git log`, which flashes skeletons on every tab switch.
  const mountedPanelIdsRef = useRef(new Set<string>())

  if (!panelVisible || !activePanel) return null

  mountedPanelIdsRef.current.add(activePanel)

  const tabs: Array<{ id: string; title: string; View: ComponentType<ViewPaneProps> }> = [
    { id: OUTPUT_PANEL_ID, title: t('output.title'), View: OutputPanelView },
    { id: PROBLEMS_PANEL_ID, title: t('workbench.problems'), View: ProblemsPanelView },
    { id: TERMINAL_PANEL_ID, title: t('terminal.title'), View: TerminalPanelView },
    ...[...panelViews.entries()]
      .filter(
        ([id]) => id !== OUTPUT_PANEL_ID && id !== TERMINAL_PANEL_ID && id !== PROBLEMS_PANEL_ID
      )
      .map(([id, View]) => {
        const fallback = panelViewTitles.get(id) ?? id
        const owner = manifests.find((manifest) =>
          (manifest.contributes.views?.panel ?? []).some((view) => view.id === id)
        )
        const fromExt = owner
          ? resolveContributionLabel(owner.id, fallback, PANEL_TITLE_KEYS[id])
          : undefined
        const key = PANEL_TITLE_KEYS[id]
        return {
          id,
          title: fromExt ?? (key ? translateOr(key, fallback) : fallback),
          View,
        }
      }),
  ]

  if (!tabs.some((tab) => tab.id === activePanel)) return null

  return (
    <section className="flex shrink-0 flex-col bg-background" style={{ height: panelHeight }}>
      <div
        className="flex h-8 shrink-0 items-stretch gap-0 border-border border-b bg-muted/35 px-1"
        role="tablist"
        aria-label={t('workbench.panelTabs')}
      >
        <div className="flex min-w-0 flex-1 items-stretch">
          {tabs.map((tab) => {
            const isActive = activePanel === tab.id
            const showBadge = tab.id === PROBLEMS_PANEL_ID && problemsBadge.total > 0
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={
                  showBadge
                    ? `${tab.title}, ${t('problems.badge', {
                        errors: String(problemsBadge.errors),
                        warnings: String(problemsBadge.warnings),
                      })}`
                    : undefined
                }
                className={cn(
                  'relative flex items-center gap-1.5 px-3 text-xs transition-colors',
                  isActive
                    ? 'bg-background font-medium text-foreground shadow-sm after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:bg-primary'
                    : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                )}
                onClick={() => setActivePanel(tab.id)}
              >
                {tab.title}
                {showBadge ? (
                  <span
                    className={cn(
                      'rounded px-1 py-px font-medium text-[10px] leading-none',
                      problemsBadge.errors > 0
                        ? 'bg-destructive/15 text-destructive'
                        : 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                    )}
                    aria-hidden
                  >
                    {problemsBadge.errors > 0 ? problemsBadge.errors : problemsBadge.warnings}
                  </span>
                ) : null}
              </button>
            )
          })}
        </div>
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="my-0.5 size-6 shrink-0 self-center"
                onClick={() => setPanelVisible(false)}
                aria-label={t('workbench.closePanel')}
              >
                <X className="size-3.5" aria-hidden />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top">{t('workbench.closePanel')}</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
      <div className="relative min-h-0 flex-1 overflow-hidden">
        {tabs.map((tab) => {
          if (!mountedPanelIdsRef.current.has(tab.id)) return null
          const isActive = activePanel === tab.id
          const View = tab.View
          return (
            <div
              key={tab.id}
              role="tabpanel"
              hidden={!isActive}
              inert={!isActive}
              className="h-full min-h-0 overflow-hidden"
            >
              <View project={project} />
            </div>
          )
        })}
      </div>
    </section>
  )
}
