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
        'border-border/80 relative w-[min(20rem,calc(100vw-2rem))] overflow-visible rounded-lg border',
        'bg-popover text-popover-foreground shadow-lg shadow-black/10',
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
          className="from-primary/80 via-primary/40 h-0.5 bg-gradient-to-r to-transparent"
          aria-hidden
        />

        <div className="space-y-3 p-3">
          <div className="flex items-start gap-2.5">
            <div
              className={cn(
                'mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full',
                'bg-primary/15 text-primary ring-primary/25 text-[10px] font-semibold ring-1'
              )}
              aria-hidden
            >
              {authorInitials(author)}
            </div>

            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="truncate text-[12px] leading-snug font-semibold tracking-tight">
                {author}
              </p>
              <p
                className="text-muted-foreground flex items-center gap-1 text-[10px]"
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
              'border-border/50 bg-muted/25 flex w-full items-start gap-1.5 rounded-md border px-2 py-1.5 text-left',
              'hover:border-primary/30 hover:bg-muted/45 transition-colors outline-none',
              'focus-visible:ring-ring focus-visible:ring-2'
            )}
            title={t('ui.blame.viewInHistory')}
            onClick={() => onOpenInHistory?.()}
          >
            <GitCommitHorizontal
              className="text-muted-foreground mt-0.5 size-3.5 shrink-0"
              aria-hidden
            />
            <span className="min-w-0 text-[12px] leading-snug font-medium">{summary}</span>
          </button>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
            <ClickToCopy
              value={blame.hash}
              className={cn(
                'border-border/70 bg-muted/50 inline-flex items-center rounded-md border',
                'text-foreground/85 px-1.5 py-0.5 font-mono text-[10px] tabular-nums',
                'hover:bg-muted hover:text-foreground transition-colors',
                'focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none'
              )}
              tooltipLabel={t('ui.blame.copySha')}
            >
              {short}
            </ClickToCopy>

            {showStats && stats ? (
              <>
                <span className="inline-flex items-center gap-2 font-mono text-[11px] tabular-nums">
                  <span className="text-success inline-flex items-center gap-0.5">
                    <Plus className="size-3" aria-hidden />
                    {stats.insertions}
                  </span>
                  <span className="text-destructive inline-flex items-center gap-0.5">
                    <Minus className="size-3" aria-hidden />
                    {stats.deletions}
                  </span>
                </span>
                <span className="text-muted-foreground inline-flex items-center gap-1 text-[11px] tabular-nums">
                  <Files className="size-3" aria-hidden />
                  {stats.filesChanged} {filesLabel}
                </span>
              </>
            ) : null}
          </div>

          {links.length > 0 ? (
            <div className="border-border/50 space-y-0.5 border-t pt-2">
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
