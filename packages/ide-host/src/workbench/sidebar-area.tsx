import { useWorkbenchStore } from './workbench-store'

export function SidebarArea() {
  const activeSidebarView = useWorkbenchStore((s) => s.activeSidebarView)
  const sidebarViews = useWorkbenchStore((s) => s.sidebarViews)
  const sidebarWidth = useWorkbenchStore((s) => s.sidebarWidth)
  const project = useWorkbenchStore((s) => s.project)

  const View = activeSidebarView ? sidebarViews.get(activeSidebarView) : null

  return (
    <aside
      className="flex shrink-0 flex-col border-r border-border bg-sidebar"
      style={{ width: sidebarWidth }}
    >
      {View ? <View project={project} /> : null}
    </aside>
  )
}
