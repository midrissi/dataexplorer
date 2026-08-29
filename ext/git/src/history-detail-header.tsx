import { ClickToCopy, cn } from '@4d/ui'
import { GitCommitHorizontal } from 'lucide-react'
import type { GitCommitEntry } from './git-types'
import { formatCommitWhen } from './history-graph'

function authorInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0] ?? ''}${parts[parts.length - 1]?.[0] ?? ''}`.toUpperCase()
}

export function HistoryDetailHeader({ commit }: { commit: GitCommitEntry }) {
  const when = formatCommitWhen(commit.date)
  const absolute = (() => {
    const time = Date.parse(commit.date)
    if (Number.isNaN(time)) return commit.date
    return new Date(time).toLocaleString()
  })()

  return (
    <div className="space-y-3">
      <div className="flex items-start gap-3">
        <div
          className={cn(
            'mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full',
            'bg-primary/15 font-semibold text-[11px] text-primary ring-1 ring-primary/20'
          )}
          aria-hidden
        >
          {authorInitials(commit.author)}
        </div>

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-start gap-1.5">
            <GitCommitHorizontal
              className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
              aria-hidden
            />
            <h2 className="min-w-0 font-semibold text-[13px] leading-snug tracking-tight">
              {commit.subject || '(no subject)'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
            <span className="font-medium text-foreground/85">{commit.author}</span>
            <span className="text-border" aria-hidden>
              ·
            </span>
            <span title={absolute}>{when}</span>
            <ClickToCopy
              value={commit.hash}
              className={cn(
                'inline-flex items-center rounded-sm border border-border/70 bg-muted/50',
                'px-1.5 py-px font-mono text-[10px] text-foreground/80 tabular-nums',
                'transition-colors hover:bg-muted hover:text-foreground',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
              )}
              tooltipLabel="Copy SHA"
            >
              {commit.shortHash}
            </ClickToCopy>
          </div>
        </div>
      </div>

      {commit.body ? (
        <div
          className={cn(
            'relative rounded-md border border-border/60 bg-muted/20',
            'px-3 py-2.5 text-[11px] text-muted-foreground leading-relaxed'
          )}
        >
          <div
            className="absolute top-2 bottom-2 left-0 w-0.5 rounded-full bg-border"
            aria-hidden
          />
          <p className="whitespace-pre-wrap pl-2">{commit.body}</p>
        </div>
      ) : null}
    </div>
  )
}
