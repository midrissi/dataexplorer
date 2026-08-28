import { useWorkbenchStore } from './workbench-store'

export function SidebarArea() {
  const activeSidebarView = useWorkbenchStore((s) => s.activeSidebarView)
  const sidebarViews = useWorkbenchStore((s) => s.sidebarViews)
  const project = useWorkbenchStore((s) => s.project)

  const View = activeSidebarView ? sidebarViews.get(activeSidebarView) : null

  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-border bg-sidebar">
      {View ? <View project={project} /> : null}
    </aside>
  )
}
