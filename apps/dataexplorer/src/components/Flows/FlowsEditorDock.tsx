import {
  Button,
  cn,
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
import { isMobileShell } from '~/lib/platform'
import { FlowRunToolbar } from './FlowRunToolbar'

/** Inactive tabs stay mounted (`forceMount`) and are only CSS-hidden. */
const TAB_CONTENT = 'mt-0 flex min-h-0 flex-1 flex-col overflow-hidden data-[state=inactive]:hidden'
const TAB_TRIGGER = 'h-8 gap-1.5 px-2.5 text-xs'
const TAB_TRIGGER_MOBILE = 'h-8 w-8 gap-0 px-0'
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
  const mobile = isMobileShell()
  const bodyHeight = collapsed ? FLOWS_DOCK_HEADER_HEIGHT : height
  const triggerClass = mobile ? TAB_TRIGGER_MOBILE : TAB_TRIGGER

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
              <TabsTrigger value="library" className={triggerClass} aria-label={t('flows.library')}>
                <GitBranch className={TAB_ICON} aria-hidden />
                <span className={cn(mobile && 'sr-only')}>{t('flows.library')}</span>
              </TabsTrigger>
              <TabsTrigger value="nodes" className={triggerClass} aria-label={t('flows.palette')}>
                <Boxes className={TAB_ICON} aria-hidden />
                <span className={cn(mobile && 'sr-only')}>{t('flows.palette')}</span>
              </TabsTrigger>
              <TabsTrigger
                value="inspector"
                className={triggerClass}
                aria-label={t('flows.dockInspector')}
              >
                <SlidersHorizontal className={TAB_ICON} aria-hidden />
                <span className={cn(mobile && 'sr-only')}>{t('flows.dockInspector')}</span>
              </TabsTrigger>
              <TabsTrigger value="log" className={triggerClass} aria-label={t('flows.dockLog')}>
                <ScrollText className={TAB_ICON} aria-hidden />
                <span className={cn(mobile && 'sr-only')}>{t('flows.dockLog')}</span>
              </TabsTrigger>
              {showAiTab ? (
                <TabsTrigger value="ai" className={triggerClass} aria-label={t('flows.dockAi')}>
                  <Sparkles className={TAB_ICON} aria-hidden />
                  <span className={cn(mobile && 'sr-only')}>{t('flows.dockAi')}</span>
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
        <div
          className={cn(
            'flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden',
            collapsed && 'hidden'
          )}
        >
          <TabsContent forceMount value="library" className={TAB_CONTENT}>
            {library}
          </TabsContent>
          <TabsContent forceMount value="nodes" className={TAB_CONTENT}>
            {nodes}
          </TabsContent>
          <TabsContent forceMount value="inspector" className={TAB_CONTENT}>
            {inspector}
          </TabsContent>
          <TabsContent forceMount value="log" className={TAB_CONTENT}>
            {log}
          </TabsContent>
          {showAiTab ? (
            <TabsContent forceMount value="ai" className={TAB_CONTENT}>
              {ai}
            </TabsContent>
          ) : null}
        </div>
      </Tabs>
    </div>
  )
}
