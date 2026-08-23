import { cn } from '@4d/ui'
import { Check, ChevronRight, Circle, Loader2, SkipForward, Timer, X } from 'lucide-react'
import { useState } from 'react'
import { useFlowLogSelectNode } from '~/components/Flows/FlowLogSelectNodeContext'
import { useTranslation } from '~/i18n'
import type { FormattedTerminalResult } from '~/lib/terminal'

function StatusIcon({ status, hot }: { status: string; hot: boolean }) {
  const cls = 'size-3 shrink-0'
  if (status === 'error') return <X className={cn(cls, 'text-destructive')} aria-hidden />
  if (status === 'running' || status === 'paused') {
    return (
      <Loader2 className={cn(cls, 'animate-spin text-amber-600 dark:text-amber-400')} aria-hidden />
    )
  }
  if (status === 'skipped')
    return <SkipForward className={cn(cls, 'text-muted-foreground')} aria-hidden />
  if (status === 'pending')
    return <Circle className={cn(cls, 'text-muted-foreground/50')} aria-hidden />
  if (hot) return <Timer className={cn(cls, 'text-amber-600 dark:text-amber-400')} aria-hidden />
  return <Check className={cn(cls, 'text-muted-foreground')} aria-hidden />
}

function durationTone(percent: number | null, status: string): string {
  if (status === 'error') return 'font-semibold text-destructive'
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

/** Collapsed-by-default timeline; details as a compact table. */
export function TimingResultCell({
  result,
}: {
  result: Extract<FormattedTerminalResult, { kind: 'timing' }>
}) {
  const { t } = useTranslation()
  const selectNode = useFlowLogSelectNode()
  const [open, setOpen] = useState(false)
  const label = open ? t('flows.timingCollapse') : t('flows.timingExpand')

  return (
    <div className="min-w-0 max-w-full select-text font-mono text-[11px] leading-4">
      <button
        type="button"
        className="flex w-full min-w-0 items-center gap-1 rounded-sm text-left hover:bg-muted/40"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((v) => !v)}
      >
        <ChevronRight
          className={cn(
            'size-3.5 shrink-0 text-muted-foreground transition-transform',
            open && 'rotate-90'
          )}
          aria-hidden
        />
        <Timer className="size-3.5 shrink-0 text-primary" aria-hidden />
        <span className="min-w-0 truncate font-semibold text-foreground">{result.title}</span>
        <span className="shrink-0 text-muted-foreground">·</span>
        <span className="shrink-0 font-semibold text-amber-800 tabular-nums dark:text-amber-300">
          {result.totalLabel}
        </span>
        <span className="shrink-0 text-muted-foreground">
          {' '}
          {t('flows.timingTotalSuffix')} · {t('flows.blockCount', { count: result.rows.length })}
        </span>
      </button>
      {open ? (
        <table className="mt-1 w-max min-w-0 max-w-lg border-collapse text-[11px] leading-4">
          <thead>
            <tr className="text-muted-foreground">
              <th className="w-4 px-0.5 py-0.5 font-normal" aria-hidden />
              <th className="max-w-[14rem] px-1 py-0.5 text-left font-normal">
                {t('flows.timingColBlock')}
              </th>
              <th className="px-1 py-0.5 text-right font-normal">{t('flows.timingColDuration')}</th>
              <th className="w-10 px-1 py-0.5 text-right font-normal">
                {t('flows.timingColShare')}
              </th>
            </tr>
          </thead>
          <tbody>
            {result.rows.map((row) => {
              const hot = row.percent != null && row.percent >= 40
              const name = (
                <span className={cn('min-w-0 truncate', nameTone(row.percent, row.status))}>
                  {row.name}
                </span>
              )
              return (
                <tr key={row.nodeId} className="border-border/40 border-t">
                  <td className="px-0.5 py-0.5 align-middle">
                    <StatusIcon status={row.status} hot={hot} />
                  </td>
                  <td className="max-w-[14rem] px-1 py-0.5 align-middle">
                    {selectNode ? (
                      <button
                        type="button"
                        className="flex min-w-0 max-w-full items-center text-left hover:underline"
                        onClick={() => selectNode(row.nodeId)}
                        aria-label={t('flows.logSelectNode', { id: row.nodeId })}
                      >
                        {name}
                      </button>
                    ) : (
                      name
                    )}
                  </td>
                  <td
                    className={cn(
                      'whitespace-nowrap px-1 py-0.5 text-right align-middle tabular-nums',
                      durationTone(row.percent, row.status)
                    )}
                  >
                    {row.durationLabel}
                  </td>
                  <td
                    className={cn(
                      'whitespace-nowrap px-1 py-0.5 text-right align-middle tabular-nums',
                      hot
                        ? 'font-semibold text-amber-800 dark:text-amber-300'
                        : 'text-muted-foreground/70'
                    )}
                  >
                    {row.percent != null ? `${Math.round(row.percent)}%` : '—'}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      ) : null}
    </div>
  )
}
