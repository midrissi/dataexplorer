import { useWorkbenchStore } from './workbench-store'

export function PanelArea() {
  const activePanel = useWorkbenchStore((s) => s.activePanel)
  const panelViews = useWorkbenchStore((s) => s.panelViews)
  const panelVisible = useWorkbenchStore((s) => s.panelVisible)
  const project = useWorkbenchStore((s) => s.project)

  if (!panelVisible || !activePanel) return null
  const View = panelViews.get(activePanel)
  if (!View) return null

  return (
    <section className="h-48 shrink-0 border-t border-border bg-background">
      <View project={project} />
    </section>
  )
}
