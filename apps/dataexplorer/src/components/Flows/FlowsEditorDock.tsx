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
import {
  Boxes,
  ChevronsDown,
  ChevronsUp,
  GitBranch,
  ScrollText,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { ResizableVerticalHandle } from '~/components/ResizablePanel'
import { useTranslation } from '~/i18n'
import type { FlowsDockTab } from '~/lib/flows/ui-state'
import { FLOWS_DOCK_HEADER_HEIGHT } from '~/lib/flows/ui-state'
import { FlowRunToolbar } from './FlowRunToolbar'

const TAB_CONTENT = 'mt-0 flex min-h-0 flex-1 flex-col overflow-hidden data-[state=inactive]:hidden'
const TAB_TRIGGER = 'h-8 gap-1.5 px-2.5 text-xs'
const TAB_ICON = 'h-3.5 w-3.5 shrink-0'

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
  ai,
  showAiTab = false,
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
  ai?: ReactNode
  showAiTab?: boolean
}) {
  const { t } = useTranslation()
  const bodyHeight = collapsed ? FLOWS_DOCK_HEADER_HEIGHT : height

  return (
    <div
      className="flex min-h-0 min-w-0 shrink-0 flex-col border-t bg-muted/10"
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
        className="flex min-h-0 min-w-0 flex-1 flex-col"
      >
        <div className="flex h-9 min-w-0 shrink-0 items-center gap-1 border-b px-2">
          <div className="scrollbar-none min-w-0 flex-1 touch-pan-x overflow-x-auto overscroll-x-contain [-ms-overflow-style:none] [-webkit-overflow-scrolling:touch] [&::-webkit-scrollbar]:hidden">
            <TabsList className="h-8 w-max bg-transparent p-0">
              <TabsTrigger value="library" className={TAB_TRIGGER}>
                <GitBranch className={TAB_ICON} aria-hidden />
                {t('flows.library')}
              </TabsTrigger>
              <TabsTrigger value="nodes" className={TAB_TRIGGER}>
                <Boxes className={TAB_ICON} aria-hidden />
                {t('flows.palette')}
              </TabsTrigger>
              <TabsTrigger value="inspector" className={TAB_TRIGGER}>
                <SlidersHorizontal className={TAB_ICON} aria-hidden />
                {t('flows.dockInspector')}
              </TabsTrigger>
              <TabsTrigger value="log" className={TAB_TRIGGER}>
                <ScrollText className={TAB_ICON} aria-hidden />
                {t('flows.dockLog')}
              </TabsTrigger>
              {showAiTab ? (
                <TabsTrigger value="ai" className={TAB_TRIGGER}>
                  <Sparkles className={TAB_ICON} aria-hidden />
                  {t('flows.dockAi')}
                </TabsTrigger>
              ) : null}
            </TabsList>
          </div>
          <FlowRunToolbar tab={tab} />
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
            {showAiTab ? (
              <TabsContent value="ai" className={TAB_CONTENT}>
                {ai}
              </TabsContent>
            ) : null}
          </>
        )}
      </Tabs>
    </div>
  )
}
