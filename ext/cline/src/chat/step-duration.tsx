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
        'bg-muted/60 text-muted-foreground shrink-0 rounded px-1 py-px font-mono text-[9px] tabular-nums'
      }
      title={label}
    >
      {label}
    </span>
  )
}
