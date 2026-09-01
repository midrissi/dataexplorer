import { formatDurationMs } from './format-duration'

/** Compact muted duration chip for step headers. */
export function StepDuration({
  durationMs,
  className,
}: {
  durationMs?: number
  className?: string
}) {
  const label = formatDurationMs(durationMs)
  if (!label) return null
  return (
    <span
      className={
        className ??
        'shrink-0 rounded bg-muted/60 px-1 py-px font-mono text-[9px] text-muted-foreground tabular-nums'
      }
      title={label}
    >
      {label}
    </span>
  )
}
