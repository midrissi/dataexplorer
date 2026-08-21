import { cn, JobProgress, JobProgressCount } from '@4d/ui'
import { GitBranch, Loader2, Pause } from 'lucide-react'
import { useTranslation } from '~/i18n'
import type { FlowRunState } from '~/lib/flows'

function statusLabelKey(status: FlowRunState['status']): string {
  switch (status) {
    case 'running':
    case 'pausing':
      return 'flows.statusRunning'
    case 'paused':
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
  const { status, completed, total, currentNodeName, flowName } = run
  const inFlight = status === 'running' || status === 'pausing'
  const statusText = t(statusLabelKey(status))
  const nodeText = currentNodeName?.trim() || null
  const fillCurrent = Math.min(completed + (inFlight && total > 0 ? 1 : 0), total)
  const countLabel = t('flows.stepProgress', { completed, total })
  const ariaLabel = t('flows.footerTooltip', {
    name: flowName,
    node: nodeText ?? '—',
    completed,
    total,
  })

  const Icon = status === 'paused' ? Pause : inFlight ? Loader2 : GitBranch

  return (
    <JobProgress
      className={cn(compact && '[&_.job-progress__content]:max-w-48', className)}
      icon={<Icon className={cn('size-3.5', inFlight && 'animate-spin')} aria-hidden />}
      label={
        <>
          <span className="min-w-0 truncate">
            {statusText}
            {nodeText ? ` · ${nodeText}` : ''}
          </span>
          <JobProgressCount>{countLabel}</JobProgressCount>
        </>
      }
      labelKey={`${status}-${completed}-${currentNodeName ?? ''}`}
      ariaLabel={ariaLabel}
      current={fillCurrent}
      total={total}
      indeterminate={total <= 0}
    />
  )
}
