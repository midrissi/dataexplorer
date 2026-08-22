import { Button, cn, JobProgress, Popover, PopoverContent, PopoverTrigger } from '@4d/ui'
import { ArrowRight, CircleDot, GitBranch, Loader2, Pause, Play, Square } from 'lucide-react'
import { useState } from 'react'
import { MobileDockButton } from '~/components/MobileDockButton'
import { useTranslation } from '~/i18n'
import type { FlowRunState } from '~/lib/flows'
import { isMobileShell } from '~/lib/platform'
import { useFlowRun, useFlowsStore } from '~/store/flows'
import { useIsFlowsTabActive, useTabsStore } from '~/store/tabs'
import { flowRunStatusLabelKey } from './FlowRunProgress'

function runChrome(run: FlowRunState): {
  trigger: string
  icon: string
  dot: string
  border: string
} {
  const atBreakpoint = run.status === 'paused' && run.pauseReason === 'breakpoint'
  if (atBreakpoint) {
    return {
      trigger: 'border-red-500/30 bg-red-500/10 text-red-800 hover:bg-red-500/15 dark:text-red-200',
      icon: 'border-red-500/35 bg-red-500/10 text-red-600 dark:text-red-300',
      dot: 'bg-red-500',
      border: 'border-red-500/25',
    }
  }
  if (run.status === 'paused') {
    return {
      trigger:
        'border-amber-500/25 bg-amber-500/10 text-amber-900 hover:bg-amber-500/15 dark:text-amber-200',
      icon: 'border-amber-500/35 bg-amber-500/10 text-amber-600 dark:text-amber-300',
      dot: 'bg-amber-500',
      border: 'border-amber-500/25',
    }
  }
  if (run.status === 'stopping') {
    return {
      trigger: 'border-destructive/25 bg-destructive/10 text-destructive hover:bg-destructive/15',
      icon: 'border-destructive/35 bg-destructive/10 text-destructive',
      dot: 'bg-destructive',
      border: 'border-destructive/25',
    }
  }
  return {
    trigger: 'border-primary/25 bg-primary/10 text-foreground hover:bg-primary/15',
    icon: 'border-primary/35 bg-primary/10 text-primary',
    dot: 'animate-pulse bg-primary',
    border: 'border-primary/25',
  }
}

function runStatusIcon(run: FlowRunState, className: string) {
  const atBreakpoint = run.status === 'paused' && run.pauseReason === 'breakpoint'
  const inFlight = run.status === 'running' || run.status === 'pausing'
  if (atBreakpoint) return <CircleDot className={cn(className, 'fill-current')} aria-hidden />
  if (run.status === 'paused') return <Pause className={className} aria-hidden />
  if (run.status === 'stopping') return <Square className={className} aria-hidden />
  if (inFlight) return <Loader2 className={cn(className, 'animate-spin')} aria-hidden />
  return <GitBranch className={className} aria-hidden />
}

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
  const [open, setOpen] = useState(false)

  const openFlow = () => {
    if (run?.flowId) selectFlow(run.flowId)
    setOpen(false)
    openFlowsTab()
  }

  const active =
    hasRunSession &&
    run != null &&
    (run.status === 'running' ||
      run.status === 'pausing' ||
      run.status === 'paused' ||
      run.status === 'stopping')

  if (!active || !run) {
    if (mobile) {
      return (
        <MobileDockButton
          label={t('tabs.flows')}
          pressed={flowsTabActive}
          onClick={() => openFlowsTab()}
          aria-label={t('flows.openFlows')}
        >
          <GitBranch className="h-5 w-5" />
        </MobileDockButton>
      )
    }
    return (
      <Button
        variant={flowsTabActive ? 'secondary' : 'ghost'}
        size="sm"
        className="relative h-6 gap-1.5 px-2 text-[11px]"
        onClick={() => openFlowsTab()}
        aria-label={t('flows.openFlows')}
        aria-pressed={flowsTabActive}
        title={t('flows.openFlows')}
      >
        <GitBranch className="h-3 w-3" />
        <span>{t('tabs.flows')}</span>
      </Button>
    )
  }

  const chrome = runChrome(run)
  const nodeText = run.currentNodeName?.trim() || '—'
  const statusText = t(flowRunStatusLabelKey(run))
  const inFlight = run.status === 'running' || run.status === 'pausing'
  const paused = run.status === 'paused'
  const stopping = run.status === 'stopping'
  const fillCurrent = Math.min(run.completed + (inFlight && run.total > 0 ? 1 : 0), run.total)
  const percent = run.total > 0 ? Math.min((fillCurrent / run.total) * 100, 100) : 0
  const label = t('flows.footerTooltip', {
    name: run.flowName,
    node: nodeText,
    completed: run.completed,
    total: run.total,
  })

  return (
    <Popover open={open} onOpenChange={setOpen}>
      {mobile ? (
        <PopoverTrigger asChild>
          <MobileDockButton
            label={t('tabs.flows')}
            pressed
            className={cn('relative', chrome.trigger)}
            aria-label={label}
            aria-expanded={open}
          >
            {runStatusIcon(run, 'h-5 w-5')}
            <span
              className={cn('absolute top-1.5 right-[28%] h-2 w-2 rounded-full', chrome.dot)}
              aria-hidden
            />
            {run.total > 0 ? (
              <span
                className="pointer-events-none absolute inset-x-1.5 bottom-1 h-0.5 bg-current/15"
                aria-hidden
              >
                <span
                  className="block h-full bg-current/70 transition-[width] duration-300 ease-out"
                  style={{ width: `${percent}%` }}
                />
              </span>
            ) : null}
          </MobileDockButton>
        </PopoverTrigger>
      ) : (
        <PopoverTrigger asChild>
          <Button
            variant="secondary"
            size="sm"
            className={cn('relative h-6 gap-1.5 px-2 pr-3 text-[11px]', chrome.trigger)}
            aria-label={label}
            aria-expanded={open}
            title={label}
          >
            {runStatusIcon(run, 'h-3 w-3')}
            <span className="max-w-40 truncate" aria-live="polite">
              {t('flows.footerLabel')}: {run.flowName}
            </span>
            <span className="font-medium tabular-nums">
              {t('flows.stepProgress', {
                completed: run.completed,
                total: run.total,
              })}
            </span>
            <span
              className={cn('absolute top-1 right-1 h-1.5 w-1.5 rounded-full', chrome.dot)}
              aria-hidden
            />
            {run.total > 0 ? (
              <span
                className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-current/15"
                aria-hidden
              >
                <span
                  className="block h-full bg-current/70 transition-[width] duration-300 ease-out"
                  style={{ width: `${percent}%` }}
                />
              </span>
            ) : null}
          </Button>
        </PopoverTrigger>
      )}

      <PopoverContent
        side="top"
        align="start"
        sideOffset={6}
        className={cn('w-64 p-0', chrome.border)}
      >
        <div className="flex items-center gap-2 px-2.5 pt-2">
          <div
            className={cn(
              'flex size-6 shrink-0 items-center justify-center rounded-md border',
              chrome.icon
            )}
          >
            {runStatusIcon(run, 'h-3.5 w-3.5')}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <p className="truncate font-medium text-xs leading-none">{run.flowName}</p>
              <span className="shrink-0 text-[10px] text-muted-foreground tabular-nums">
                {t('flows.stepProgress', {
                  completed: run.completed,
                  total: run.total,
                })}
              </span>
            </div>
            <p className="mt-0.5 truncate text-[11px] text-muted-foreground leading-none">
              {statusText}
              {run.currentNodeName?.trim() ? (
                <>
                  <span className="text-muted-foreground/50"> · </span>
                  <span className="text-foreground">{run.currentNodeName}</span>
                </>
              ) : null}
            </p>
          </div>
        </div>

        <div className="px-2.5 pt-2">
          <JobProgress
            className="w-full [&_.job-progress__content]:max-w-none [&_.job-progress__content]:gap-0 [&_.job-progress__label]:sr-only"
            label={t('flows.footerStepOf', {
              completed: run.completed,
              total: run.total,
            })}
            labelKey={`${run.status}-${run.completed}-${run.total}`}
            ariaLabel={label}
            current={fillCurrent}
            total={run.total}
            indeterminate={run.total <= 0}
          />
        </div>

        <div className="flex gap-1.5 px-2.5 py-2">
          {paused ? (
            <Button
              type="button"
              size="sm"
              className="h-7 flex-1 gap-1 text-[11px] shadow-none"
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
              className="h-7 flex-1 gap-1 text-[11px] shadow-none"
              onClick={pauseRun}
              disabled={stopping || run.status === 'pausing'}
            >
              {run.status === 'pausing' ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Pause className="h-3 w-3" />
              )}
              {t('flows.pause')}
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="destructive"
            className="h-7 gap-1 px-2.5 text-[11px] shadow-none"
            onClick={stopRun}
            disabled={stopping}
          >
            {stopping ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Square className="h-3 w-3" />
            )}
            {t('flows.stop')}
          </Button>
        </div>

        <div className="border-border/60 border-t">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-7 w-full justify-between rounded-none px-2.5 text-[11px] text-muted-foreground shadow-none hover:text-foreground"
            onClick={openFlow}
          >
            {t('flows.openFlows')}
            <ArrowRight className="h-3 w-3" />
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
