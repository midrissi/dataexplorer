import { ClickToCopy, cn, Markdown } from '@4d/ui'
import { Files, GitCommitHorizontal, Minus, Plus } from 'lucide-react'
import { authorInitials } from './author-initials'
import type { GitCommitEntry, GitCommitStats } from './git-types'
import { formatCommitWhen } from './history-graph'
import { ScmRemoteRow } from './scm-remote-row'
import type { ScmCommitLink } from './scm-remote-url'
import { useGitT } from './use-git-t'

export function HistoryDetailHeader({
  commit,
  stats,
  fileCount,
  scmLinks,
}: {
  commit: GitCommitEntry
  stats: GitCommitStats | null
  fileCount: number
  scmLinks: ScmCommitLink[]
}) {
  const t = useGitT()
  const when = formatCommitWhen(commit.date, Date.now(), t)
  const absolute = (() => {
    const time = Date.parse(commit.date)
    if (Number.isNaN(time)) return commit.date
    return new Date(time).toLocaleString()
  })()

  const changedFiles = stats?.filesChanged ?? fileCount
  const showStats = stats != null || fileCount > 0
  const showSummary = showStats || scmLinks.length > 0
  const showRemoteNames = scmLinks.length > 1
  const filesLabel = changedFiles === 1 ? t('ui.blame.file') : t('ui.blame.files')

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
              tooltipLabel={t('ui.blame.copySha')}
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
            'px-3 py-2.5 text-muted-foreground'
          )}
        >
          <div
            className="absolute top-2 bottom-2 left-0 w-0.5 rounded-full bg-border"
            aria-hidden
          />
          <Markdown density="compact" className="pl-2">
            {commit.body}
          </Markdown>
        </div>
      ) : null}

      {showSummary ? (
        <div className="space-y-1.5">
          {showStats ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1.5 text-[11px]">
              {stats ? (
                <span className="inline-flex items-center gap-2 font-mono tabular-nums">
                  <span className="inline-flex items-center gap-0.5 text-success">
                    <Plus className="size-3" aria-hidden />
                    {stats.insertions}
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-destructive">
                    <Minus className="size-3" aria-hidden />
                    {stats.deletions}
                  </span>
                </span>
              ) : null}
              <span className="inline-flex items-center gap-1 text-muted-foreground tabular-nums">
                <Files className="size-3" aria-hidden />
                {changedFiles} {filesLabel}
              </span>
            </div>
          ) : null}

          {scmLinks.length > 0 ? (
            <div
              className={cn(
                'flex flex-col gap-0.5',
                showStats ? 'border-border/50 border-t pt-1.5' : null
              )}
            >
              {scmLinks.map((link) => (
                <ScmRemoteRow key={link.url} link={link} showRemoteName={showRemoteNames} />
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
