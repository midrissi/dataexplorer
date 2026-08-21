import {
  Button,
  cn,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@4d/ui'
import { GitBranch, Loader2, Pause, Play, Square } from 'lucide-react'
import { useTranslation } from '~/i18n'
import { isMobileShell } from '~/lib/platform'
import { useFlowRun, useFlowsStore } from '~/store/flows'
import { useIsFlowsTabActive, useTabsStore } from '~/store/tabs'
import { FlowRunProgress } from './FlowRunProgress'

/** Status-bar control to open Flows; expands with run controls while a run is active. */
export function FlowsFooterControl() {
  const { t } = useTranslation()
  const mobile = isMobileShell()
  const run = useFlowRun()
  const hasRunSession = useFlowsStore((s) => s.hasRunSession)
  const pauseRun = useFlowsStore((s) => s.pauseRun)
  const resumeRun = useFlowsStore((s) => s.resumeRun)
  const stopRun = useFlowsStore((s) => s.stopRun)
  const selectFlow = useFlowsStore((s) => s.selectFlow)
  const openFlowsTab = useTabsStore((s) => s.openFlowsTab)
  const flowsTabActive = useIsFlowsTabActive()

  const openFlow = () => {
    if (run?.flowId) selectFlow(run.flowId)
    openFlowsTab()
  }

  const active =
    hasRunSession &&
    run != null &&
    (run.status === 'running' ||
      run.status === 'pausing' ||
      run.status === 'paused' ||
      run.status === 'stopping')

  // Idle: always-visible entry to the Flows editor
  if (!active || !run) {
    return (
      <TooltipProvider delayDuration={250}>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant={flowsTabActive ? 'secondary' : 'ghost'}
              size={mobile ? 'icon' : 'sm'}
              className={cn('relative', mobile ? 'h-11 w-11' : 'h-6 gap-1.5 px-2 text-[11px]')}
              onClick={() => openFlowsTab()}
              aria-label={t('flows.openFlows')}
              aria-pressed={flowsTabActive}
            >
              <GitBranch className="h-3 w-3" />
              {!mobile ? <span>{t('tabs.flows')}</span> : null}
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top">{t('flows.openFlows')}</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    )
  }

  const label = t('flows.footerTooltip', {
    name: run.flowName,
    node: run.currentNodeName ?? '—',
    completed: run.completed,
    total: run.total,
  })

  return (
    <Popover>
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <PopoverTrigger asChild>
              <Button
                variant="ghost"
                size={mobile ? 'icon' : 'sm'}
                className={cn('relative', mobile ? 'h-11 w-11' : 'h-6 gap-1.5 px-2 text-[11px]')}
                onClick={openFlow}
                aria-label={label}
              >
                {run.status === 'running' || run.status === 'pausing' ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : run.status === 'paused' ? (
                  <Pause className="h-3 w-3" />
                ) : (
                  <GitBranch className="h-3 w-3" />
                )}
                {!mobile ? (
                  <span className="max-w-35 truncate" aria-live="polite">
                    {t('flows.footerLabel')}: {run.flowName}{' '}
                    {t('flows.stepProgress', {
                      completed: run.completed,
                      total: run.total,
                    })}
                  </span>
                ) : null}
              </Button>
            </PopoverTrigger>
          </TooltipTrigger>
          <TooltipContent side="top">{label}</TooltipContent>
        </Tooltip>
      </TooltipProvider>
      <PopoverContent side="top" className="w-72 space-y-3 p-3">
        <div className="space-y-2">
          <div className="font-medium text-xs leading-none">{run.flowName}</div>
          <FlowRunProgress run={run} className="w-full [&_.job-progress__content]:max-w-none" />
        </div>
        <div className="flex gap-1">
          {run.status === 'paused' ? (
            <Button
              type="button"
              size="sm"
              className="h-7 flex-1 gap-1 text-xs"
              onClick={resumeRun}
            >
              <Play className="h-3 w-3" />
              {t('flows.resume')}
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className="h-7 flex-1 gap-1 text-xs"
              onClick={pauseRun}
            >
              <Pause className="h-3 w-3" />
              {t('flows.pause')}
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="destructive"
            className="h-7 flex-1 gap-1 text-xs"
            onClick={stopRun}
          >
            <Square className="h-3 w-3" />
            {t('flows.stop')}
          </Button>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-7 w-full text-xs"
          onClick={openFlow}
        >
          {t('flows.openFlows')}
        </Button>
      </PopoverContent>
    </Popover>
  )
}
