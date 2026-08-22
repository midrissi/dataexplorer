import { FlowsWorkspace } from './FlowsWorkspace'

/** Singleton overlay — one Flows workspace per app (tab is reused). */
export function FlowsTabView() {
  return (
    <div className="h-full min-h-0 min-w-0 overflow-hidden bg-background">
      <FlowsWorkspace />
    </div>
  )
}
