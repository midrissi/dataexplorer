import { Button, cn, Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@4d/ui'
import { X } from 'lucide-react'
import { translateOr } from '../i18n/messages'
import { useIdeTranslation } from '../i18n/provider'
import { resolveContributionLabel } from '../services/extension-i18n'
import { OutputPanelView } from './output-panel'
import { useWorkbenchStore } from './workbench-store'

const OUTPUT_PANEL_ID = 'workbench.output'

const PANEL_TITLE_KEYS: Record<string, string> = {
  'workbench.output': 'output.title',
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

  if (!panelVisible || !activePanel) return null

  const tabs: Array<{ id: string; title: string }> = [
    { id: OUTPUT_PANEL_ID, title: t('output.title') },
    ...[...panelViews.keys()]
      .filter((id) => id !== OUTPUT_PANEL_ID)
      .map((id) => {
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
        }
      }),
  ]

  const View = activePanel === OUTPUT_PANEL_ID ? OutputPanelView : panelViews.get(activePanel)

  if (!View) return null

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
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={cn(
                  'relative px-3 text-xs transition-colors',
                  isActive
                    ? 'bg-background font-medium text-foreground shadow-sm after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:bg-primary'
                    : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                )}
                onClick={() => setActivePanel(tab.id)}
              >
                {tab.title}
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
      <div className="min-h-0 flex-1 overflow-hidden" role="tabpanel">
        <View project={project} />
      </div>
    </section>
  )
}
