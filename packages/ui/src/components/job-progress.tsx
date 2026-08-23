import { X } from 'lucide-react'
import { type ReactNode, useLayoutEffect, useState } from 'react'
import { cn } from '../lib/utils'
import { Button } from './button'
import './job-progress.css'

export type JobProgressProps = {
  label: ReactNode
  icon?: ReactNode
  current?: number
  total?: number
  indeterminate?: boolean
  /** Spin the icon without remounting it (avoids CSS animation restart). */
  spinning?: boolean
  onCancel?: () => void
  cancelLabel?: string
  className?: string
  /** When this changes, replay the label enter animation (phase changes only). */
  labelKey?: string | number
  ariaLabel?: string
}

export function JobProgress({
  label,
  icon,
  current = 0,
  total = 0,
  indeterminate = false,
  spinning = false,
  onCancel,
  cancelLabel,
  className,
  labelKey,
  ariaLabel,
}: JobProgressProps) {
  const safeTotal = Number.isFinite(total) ? Math.max(0, total) : 0
  const safeCurrent = Number.isFinite(current) ? Math.max(0, current) : 0
  const percent = safeTotal > 0 ? Math.min((safeCurrent / safeTotal) * 100, 100) : 0
  const sweeping = indeterminate || safeTotal <= 0
  const [labelEntering, setLabelEntering] = useState(false)

  useLayoutEffect(() => {
    if (labelKey == null) return
    setLabelEntering(true)
    const id = window.setTimeout(() => setLabelEntering(false), 200)
    return () => window.clearTimeout(id)
  }, [labelKey])

  return (
    <output
      className={cn('job-progress', className)}
      role="progressbar"
      aria-busy="true"
      aria-valuemin={0}
      aria-valuenow={sweeping ? undefined : safeCurrent}
      aria-valuemax={sweeping ? undefined : safeTotal}
      aria-valuetext={sweeping || safeTotal <= 0 ? undefined : `${safeCurrent} / ${safeTotal}`}
      aria-label={ariaLabel ?? (typeof label === 'string' ? label : undefined)}
    >
      {icon ? (
        <span
          className={cn('job-progress__icon', spinning && 'job-progress__icon--busy')}
          aria-hidden
        >
          {icon}
        </span>
      ) : null}
      <span className="job-progress__content">
        <span
          key={labelKey}
          className={cn('job-progress__label', labelEntering && 'job-progress__label--enter')}
        >
          {label}
        </span>
        <span
          className={cn('job-progress__track', sweeping && 'job-progress__track--indeterminate')}
          aria-hidden
        >
          <span
            className="job-progress__fill"
            style={sweeping ? undefined : { width: `${percent}%` }}
          />
        </span>
      </span>
      {onCancel ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="job-progress__cancel h-6 w-6 shrink-0 text-muted-foreground hover:text-destructive"
          onClick={onCancel}
          aria-label={cancelLabel}
        >
          <X className="size-3.5" aria-hidden />
        </Button>
      ) : null}
    </output>
  )
}

export function JobProgressCount({ children }: { children: ReactNode }) {
  return <span className="job-progress__count">{children}</span>
}
