import { cn } from '@4d/ui'
import { useWorkbenchStore } from './workbench-store'
import { OutputPanelView } from './output-panel'

const OUTPUT_PANEL_ID = 'workbench.output'

export function PanelArea() {
  const activePanel = useWorkbenchStore((s) => s.activePanel)
  const panelViews = useWorkbenchStore((s) => s.panelViews)
  const panelViewTitles = useWorkbenchStore((s) => s.panelViewTitles)
  const panelVisible = useWorkbenchStore((s) => s.panelVisible)
  const setActivePanel = useWorkbenchStore((s) => s.setActivePanel)
  const panelHeight = useWorkbenchStore((s) => s.panelHeight)
  const project = useWorkbenchStore((s) => s.project)

  if (!panelVisible || !activePanel) return null

  const tabs: Array<{ id: string; title: string }> = [
    { id: OUTPUT_PANEL_ID, title: 'Output' },
    ...[...panelViews.keys()]
      .filter((id) => id !== OUTPUT_PANEL_ID)
      .map((id) => ({ id, title: panelViewTitles.get(id) ?? id })),
  ]

  const View = activePanel === OUTPUT_PANEL_ID ? OutputPanelView : panelViews.get(activePanel)

  if (!View) return null

  return (
    <section
      className="flex shrink-0 flex-col border-t border-border bg-background"
      style={{ height: panelHeight }}
    >
      <div className="flex h-8 shrink-0 items-end gap-0 border-b border-border px-1">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={cn(
              'rounded-t px-3 py-1 text-xs transition-colors',
              activePanel === tab.id
                ? 'bg-background font-medium text-foreground'
                : 'text-muted-foreground hover:text-foreground',
            )}
            onClick={() => setActivePanel(tab.id)}
          >
            {tab.title}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1">
        <View project={project} />
      </div>
    </section>
  )
}
