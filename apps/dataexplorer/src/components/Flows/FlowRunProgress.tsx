import { cn, JobProgress, JobProgressCount } from '@4d/ui'
import { CircleDot, GitBranch, Loader2, Pause } from 'lucide-react'
import { useTranslation } from '~/i18n'
import type { FlowRunState } from '~/lib/flows'

export function flowRunStatusLabelKey(run: FlowRunState): string {
  switch (run.status) {
    case 'running':
    case 'pausing':
      return 'flows.statusRunning'
    case 'paused':
      if (run.pauseReason === 'breakpoint') return 'flows.statusBreakpoint'
      if (run.pauseReason === 'step') return 'flows.statusStepPaused'
      return 'flows.statusPaused'
    case 'stopping':
    case 'cancelled':
      return 'flows.statusCancelled'
    case 'done':
      return 'flows.statusDone'
    case 'error':
      return 'flows.statusError'
    default:
      return 'flows.statusRunning'
  }
}

/** Animated step progress for an active flow run (console header / footer). */
export function FlowRunProgress({
  run,
  className,
  compact = false,
}: {
  run: FlowRunState
  className?: string
  /** Tighter track for cramped chrome (status bar). */
  compact?: boolean
}) {
  const { t } = useTranslation()
  const { status, currentNodeName, flowName, pauseReason } = run
  const total = typeof run.total === 'number' && Number.isFinite(run.total) ? run.total : 0
  const completed =
    typeof run.completed === 'number' && Number.isFinite(run.completed) ? run.completed : 0
  const inFlight = status === 'running' || status === 'pausing'
  const atBreakpoint = status === 'paused' && pauseReason === 'breakpoint'
  const statusText = t(flowRunStatusLabelKey(run))
  const nodeText = currentNodeName?.trim() || null
  const fillCurrent = Math.min(completed + (inFlight && total > 0 ? 1 : 0), total)
  const countLabel = t('flows.stepProgress', { completed, total })
  const ariaLabel = atBreakpoint
    ? t('flows.breakpointPausedTooltip', {
        name: flowName,
        node: nodeText ?? '—',
        completed,
        total,
      })
    : t('flows.footerTooltip', {
        name: flowName,
        node: nodeText ?? '—',
        completed,
        total,
      })

  const Icon = atBreakpoint
    ? CircleDot
    : status === 'paused'
      ? Pause
      : inFlight
        ? Loader2
        : GitBranch

  return (
    <JobProgress
      className={cn(compact && '[&_.job-progress__content]:max-w-48', className)}
      spinning={inFlight}
      icon={
        <Icon
          className={cn(
            'size-3.5',
            atBreakpoint && 'fill-red-500/80 text-red-600 dark:text-red-400'
          )}
          aria-hidden
        />
      }
      label={
        <>
          <span className="min-w-0 truncate">
            {run.dryRun ? `${t('flows.dryRunBadge')} · ` : ''}
            {run.verbose ? `${t('flows.verboseBadge')} · ` : ''}
            {statusText}
            {nodeText ? ` · ${nodeText}` : ''}
          </span>
          <JobProgressCount>{countLabel}</JobProgressCount>
        </>
      }
      labelKey={`${status}-${pauseReason ?? ''}`}
      ariaLabel={ariaLabel}
      current={fillCurrent}
      total={total}
      indeterminate={total <= 0}
    />
  )
}
