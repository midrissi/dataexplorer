import {
  Button,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@4d/ui'
import { ChevronsDown, ChevronsUp } from 'lucide-react'
import type { ReactNode } from 'react'
import { ResizableVerticalHandle } from '~/components/ResizablePanel'
import { useTranslation } from '~/i18n'
import type { FlowsDockTab } from '~/lib/flows/ui-state'
import { FLOWS_DOCK_HEADER_HEIGHT } from '~/lib/flows/ui-state'
import { FlowRunToolbar } from './FlowRunToolbar'

const TAB_CONTENT = 'mt-0 flex min-h-0 flex-1 flex-col overflow-hidden data-[state=inactive]:hidden'

export function FlowsEditorDock({
  collapsed,
  height,
  tab,
  onTabChange,
  onToggleCollapsed,
  onResize,
  onResetHeight,
  library,
  nodes,
  inspector,
  log,
}: {
  collapsed: boolean
  height: number
  tab: FlowsDockTab
  onTabChange: (tab: FlowsDockTab) => void
  onToggleCollapsed: () => void
  onResize: (delta: number) => void
  onResetHeight: () => void
  library: ReactNode
  nodes: ReactNode
  inspector: ReactNode
  log: ReactNode
}) {
  const { t } = useTranslation()
  const bodyHeight = collapsed ? FLOWS_DOCK_HEADER_HEIGHT : height

  return (
    <div
      className="flex min-h-0 shrink-0 flex-col border-t bg-muted/10"
      style={{ height: bodyHeight }}
    >
      {collapsed ? null : (
        <ResizableVerticalHandle onResize={onResize} onDoubleClick={onResetHeight} />
      )}
      <Tabs
        value={tab}
        onValueChange={(v) => {
          onTabChange(v as FlowsDockTab)
          if (collapsed) onToggleCollapsed()
        }}
        className="flex min-h-0 flex-1 flex-col"
      >
        <div className="flex h-9 shrink-0 items-center gap-2 border-b px-2">
          <TabsList className="h-8 bg-transparent p-0">
            <TabsTrigger value="library" className="h-8 px-3 text-xs">
              {t('flows.library')}
            </TabsTrigger>
            <TabsTrigger value="nodes" className="h-8 px-3 text-xs">
              {t('flows.palette')}
            </TabsTrigger>
            <TabsTrigger value="inspector" className="h-8 px-3 text-xs">
              {t('flows.dockInspector')}
            </TabsTrigger>
            <TabsTrigger value="log" className="h-8 px-3 text-xs">
              {t('flows.dockLog')}
            </TabsTrigger>
          </TabsList>
          <FlowRunToolbar />
          <TooltipProvider delayDuration={250}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 shrink-0 text-muted-foreground"
                  aria-label={collapsed ? t('flows.expandDock') : t('flows.collapseDock')}
                  aria-expanded={!collapsed}
                  onClick={onToggleCollapsed}
                >
                  {collapsed ? (
                    <ChevronsUp className="h-3.5 w-3.5" aria-hidden />
                  ) : (
                    <ChevronsDown className="h-3.5 w-3.5" aria-hidden />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top">
                {collapsed ? t('flows.expandDock') : t('flows.collapseDock')}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
        {collapsed ? null : (
          <>
            <TabsContent value="library" className={TAB_CONTENT}>
              {library}
            </TabsContent>
            <TabsContent value="nodes" className={TAB_CONTENT}>
              {nodes}
            </TabsContent>
            <TabsContent value="inspector" className={TAB_CONTENT}>
              {inspector}
            </TabsContent>
            <TabsContent value="log" className={TAB_CONTENT}>
              {log}
            </TabsContent>
          </>
        )}
      </Tabs>
    </div>
  )
}
