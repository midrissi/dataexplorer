import { cn } from '@4d/ui'
import type { FormattedTerminalResult } from '~/lib/terminal'

function statusGlyph(status: string): string {
  switch (status) {
    case 'error':
      return '❌'
    case 'running':
    case 'paused':
      return '⏳'
    case 'skipped':
      return '⏭'
    case 'pending':
      return '·'
    default:
      return '✓'
  }
}

function durationTone(percent: number | null, status: string): string {
  if (status === 'error') return 'text-destructive font-semibold'
  if (status === 'running' || status === 'paused') return 'text-amber-700 dark:text-amber-400'
  if (percent != null && percent >= 40) return 'font-semibold text-amber-800 dark:text-amber-300'
  if (percent != null && percent >= 15) return 'text-foreground/90'
  return 'text-muted-foreground'
}

function nameTone(percent: number | null, status: string): string {
  if (status === 'error') return 'font-semibold text-destructive'
  if (percent != null && percent >= 40) return 'font-semibold text-foreground'
  return 'text-foreground/90'
}

/** Formatted console text for flow timing logs (colors / weight / light emoji). */
export function TimingResultCell({
  result,
}: {
  result: Extract<FormattedTerminalResult, { kind: 'timing' }>
}) {
  return (
    <div className="min-w-0 max-w-full select-text overflow-x-auto font-mono text-[11px] leading-5">
      <p className="text-foreground/90">
        <span aria-hidden>⏱ </span>
        <span className="font-semibold text-foreground">{result.title}</span>
        <span className="text-muted-foreground"> · </span>
        <span className="font-semibold text-amber-800 tabular-nums dark:text-amber-300">
          {result.totalLabel}
        </span>
        <span className="text-muted-foreground"> total · {result.rows.length} blocks</span>
      </p>
      <ul className="mt-0.5 space-y-0">
        {result.rows.map((row) => {
          const hot = row.percent != null && row.percent >= 40
          return (
            <li key={row.nodeId} className="flex min-w-0 items-baseline gap-1.5 whitespace-nowrap">
              <span className="w-4 shrink-0 text-center" aria-hidden>
                {hot ? '🔥' : statusGlyph(row.status)}
              </span>
              <span className={cn('min-w-0 truncate', nameTone(row.percent, row.status))}>
                {row.name}
              </span>
              <span className="text-muted-foreground/50" aria-hidden>
                ·
              </span>
              <span className={cn('shrink-0 tabular-nums', durationTone(row.percent, row.status))}>
                {row.durationLabel}
              </span>
              {row.percent != null ? (
                <span
                  className={cn(
                    'shrink-0 tabular-nums',
                    hot
                      ? 'font-semibold text-amber-800 dark:text-amber-300'
                      : 'text-muted-foreground/70'
                  )}
                >
                  ({Math.round(row.percent)}%)
                </span>
              ) : null}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
