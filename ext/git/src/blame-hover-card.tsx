import { ClickToCopy, cn } from '@4d/ui'
import { Calendar, Files, GitCommitHorizontal, Minus, Plus } from 'lucide-react'
import { authorInitials } from './author-initials'
import type { BlameHoverSide } from './blame-hover-placement'
import type { GitBlameLine, GitCommitStats } from './git-types'
import { formatCommitWhen } from './history-graph'
import { ScmRemoteRow } from './scm-remote-row'
import type { ScmCommitLink } from './scm-remote-url'
import { useGitT } from './use-git-t'

export function BlameHoverCard({
  blame,
  stats,
  links,
  side = 'above',
  onOpenInHistory,
  onMouseEnter,
  onMouseLeave,
}: {
  blame: GitBlameLine
  stats: GitCommitStats | null
  links: readonly ScmCommitLink[]
  side?: BlameHoverSide
  onOpenInHistory?: () => void
  onMouseEnter?: () => void
  onMouseLeave?: () => void
}) {
  const t = useGitT()
  const iso = new Date(blame.authorTime * 1000).toISOString()
  const when = formatCommitWhen(iso, Date.now(), t)
  const absolute = new Date(blame.authorTime * 1000).toLocaleString(undefined, {
    dateStyle: 'long',
    timeStyle: 'short',
  })
  const author = blame.author.trim() || '—'
  const summary = blame.summary.trim() || '—'
  const short = blame.hash.slice(0, 7)
  const showRemoteNames = links.length > 1
  const showStats = stats != null
  const filesLabel = stats && stats.filesChanged === 1 ? t('ui.blame.file') : t('ui.blame.files')

  return (
    <section
      data-blame-hover-card
      aria-label={t('ui.blame.commitDetails')}
      className={cn(
        'relative w-[min(20rem,calc(100vw-2rem))] overflow-visible rounded-lg border border-border/80',
        'bg-popover text-popover-foreground shadow-black/10 shadow-lg',
        'fade-in-0 zoom-in-95 animate-in duration-150',
        side === 'above' ? 'slide-in-from-bottom-1' : 'slide-in-from-top-1'
      )}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      {/* Hover bridge so the cursor can move from the annotation into the card. */}
      <div
        className={cn('absolute inset-x-0 h-2', side === 'above' ? 'top-full' : 'bottom-full')}
        aria-hidden
      />

      <div className="overflow-hidden rounded-lg">
        <div
          className="h-0.5 bg-gradient-to-r from-primary/80 via-primary/40 to-transparent"
          aria-hidden
        />

        <div className="space-y-3 p-3">
          <div className="flex items-start gap-2.5">
            <div
              className={cn(
                'mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full',
                'bg-primary/15 font-semibold text-[10px] text-primary ring-1 ring-primary/25'
              )}
              aria-hidden
            >
              {authorInitials(author)}
            </div>

            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="truncate font-semibold text-[12px] leading-snug tracking-tight">
                {author}
              </p>
              <p
                className="flex items-center gap-1 text-[10px] text-muted-foreground"
                title={absolute}
              >
                <Calendar className="size-3 shrink-0 opacity-70" aria-hidden />
                <span className="truncate">
                  {when}
                  <span className="text-border"> · </span>
                  {absolute}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            className={cn(
              'flex w-full items-start gap-1.5 rounded-md border border-border/50 bg-muted/25 px-2 py-1.5 text-left',
              'outline-none transition-colors hover:border-primary/30 hover:bg-muted/45',
              'focus-visible:ring-2 focus-visible:ring-ring'
            )}
            title={t('ui.blame.viewInHistory')}
            onClick={() => onOpenInHistory?.()}
          >
            <GitCommitHorizontal
              className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
              aria-hidden
            />
            <span className="min-w-0 font-medium text-[12px] leading-snug">{summary}</span>
          </button>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
            <ClickToCopy
              value={blame.hash}
              className={cn(
                'inline-flex items-center rounded-md border border-border/70 bg-muted/50',
                'px-1.5 py-0.5 font-mono text-[10px] text-foreground/85 tabular-nums',
                'transition-colors hover:bg-muted hover:text-foreground',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
              )}
              tooltipLabel={t('ui.blame.copySha')}
            >
              {short}
            </ClickToCopy>

            {showStats && stats ? (
              <>
                <span className="inline-flex items-center gap-2 font-mono text-[11px] tabular-nums">
                  <span className="inline-flex items-center gap-0.5 text-success">
                    <Plus className="size-3" aria-hidden />
                    {stats.insertions}
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-destructive">
                    <Minus className="size-3" aria-hidden />
                    {stats.deletions}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground tabular-nums">
                  <Files className="size-3" aria-hidden />
                  {stats.filesChanged} {filesLabel}
                </span>
              </>
            ) : null}
          </div>

          {links.length > 0 ? (
            <div className="space-y-0.5 border-border/50 border-t pt-2">
              {links.map((link) => (
                <ScmRemoteRow key={link.url} link={link} showRemoteName={showRemoteNames} />
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  )
}
