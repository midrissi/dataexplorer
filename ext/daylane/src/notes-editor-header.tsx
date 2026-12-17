import { cn } from '@4d/ui'
import { localizeBoardLists } from './localize-lists'
import type { BoardList, BoardListAccent } from './notes-document'
import { type DaylaneT, useDaylaneT } from './use-daylane-t'

type BoardSummary = {
  total: number
  open: number
  done: number
  today: number
  doing: number
}

const ACCENT_DOT: Record<BoardListAccent, string> = {
  muted: 'bg-muted-foreground/50',
  sky: 'bg-sky-500',
  amber: 'bg-amber-500',
  emerald: 'bg-emerald-500',
  rose: 'bg-rose-500',
  violet: 'bg-violet-500',
}

export function NotesEditorHeader({
  lists,
  countsByList,
  summary,
  progress,
  t: tProp,
}: {
  lists: BoardList[]
  countsByList: Record<string, number>
  summary: BoardSummary
  progress: number
  t?: DaylaneT
}) {
  const tHook = useDaylaneT()
  const t = tProp ?? tHook
  const displayLists = localizeBoardLists(lists, t)
  const subtitle = boardSubtitle(summary, t)
  const progressLabel = progressCaption(progress, summary, t)

  return (
    <header className="border-border/80 relative shrink-0 overflow-hidden border-b">
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_80%_at_0%_0%,color-mix(in_oklab,var(--primary)_14%,transparent),transparent_55%),radial-gradient(90%_70%_at_100%_-10%,color-mix(in_oklab,var(--muted-foreground)_8%,transparent),transparent_45%)]"
        aria-hidden
      />
      <div
        className="via-border pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent to-transparent"
        aria-hidden
      />

      <div className="bg-background/70 relative space-y-3 px-3 py-3 backdrop-blur-md md:px-4">
        <div className="flex flex-wrap items-start gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <DaylaneMark />
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <h1 className="text-base font-semibold tracking-tight">{t('meta.displayName')}</h1>
                <span className="text-muted-foreground hidden text-[10px] tracking-[0.14em] uppercase sm:inline">
                  {t('header.dailyBoard')}
                </span>
              </div>
              <p className="text-muted-foreground truncate text-[11px] leading-snug">{subtitle}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 sm:ml-auto">
            {displayLists.slice(0, 6).map((list, index) => (
              <span key={list.id} className="inline-flex items-center gap-2.5">
                {index > 0 ? <span className="bg-border/80 h-3 w-px" aria-hidden /> : null}
                <LanePulse list={list} count={countsByList[list.id] ?? 0} />
              </span>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div
            className="bg-muted/80 relative h-2 min-w-0 flex-1 overflow-hidden rounded-full shadow-[inset_0_1px_1px_color-mix(in_oklab,var(--foreground)_8%,transparent)]"
            role="progressbar"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={t('header.completionAria')}
          >
            <div
              className={cn(
                'absolute inset-y-0 left-0 rounded-full transition-[width] duration-500 ease-out',
                progress === 0
                  ? 'bg-muted-foreground/25'
                  : progress >= 100
                    ? 'bg-emerald-500 dark:bg-emerald-400'
                    : 'bg-gradient-to-r from-sky-500 via-teal-500 to-emerald-500 dark:from-sky-400 dark:via-teal-400 dark:to-emerald-400'
              )}
              style={{ width: `${progress}%` }}
            />
            <div
              className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,transparent,color-mix(in_oklab,white_28%,transparent),transparent)] opacity-40"
              aria-hidden
            />
          </div>
          <div className="flex shrink-0 flex-col items-end gap-0.5 text-right">
            <span className="text-foreground/80 text-[11px] leading-none font-medium tabular-nums">
              {summary.done}/{summary.total || 0}
            </span>
            <span className="text-muted-foreground text-[10px] leading-none">{progressLabel}</span>
          </div>
        </div>
      </div>
    </header>
  )
}

function DaylaneMark() {
  return (
    <div className="relative flex size-10 shrink-0 items-center justify-center" aria-hidden>
      <span className="absolute top-1 left-1 size-6 rotate-[-10deg] rounded-[5px] border border-amber-300/70 bg-amber-100 shadow-xs dark:border-amber-700/50 dark:bg-amber-950/80" />
      <span className="absolute top-1.5 left-2.5 size-6 rotate-[6deg] rounded-[5px] border border-sky-300/70 bg-sky-100 shadow-xs dark:border-sky-700/50 dark:bg-sky-950/80" />
      <span className="relative size-6 rotate-[-2deg] rounded-[5px] border border-rose-300/70 bg-rose-100 shadow-sm dark:border-rose-700/50 dark:bg-rose-950/80" />
    </div>
  )
}

function LanePulse({ list, count }: { list: BoardList; count: number }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 text-[10px] tabular-nums transition-opacity',
        count === 0 ? 'text-muted-foreground/55' : 'text-foreground/80'
      )}
      title={`${list.label}: ${count}`}
    >
      <span className={cn('size-1.5 rounded-full', ACCENT_DOT[list.accent])} aria-hidden />
      <span className="max-w-[4.25rem] truncate font-medium">{list.label}</span>
      <span className="text-muted-foreground">{count}</span>
    </span>
  )
}

function boardSubtitle(summary: BoardSummary, t: DaylaneT): string {
  if (summary.total === 0) return t('header.subtitleEmpty')
  if (summary.doing > 0) {
    return t('header.subtitleInFlight', {
      doing: String(summary.doing),
      today: String(summary.today),
    })
  }
  if (summary.today > 0) return t('header.subtitleToday', { today: String(summary.today) })
  if (summary.open === 0) return t('header.subtitleClear')
  return t('header.subtitleOpen', {
    open: String(summary.open),
    done: String(summary.done),
  })
}

function progressCaption(progress: number, summary: BoardSummary, t: DaylaneT): string {
  if (summary.total === 0) return t('header.progressEmpty')
  if (progress >= 100) return t('header.progressClear')
  if (progress >= 70) return t('header.progressAlmost', { progress: String(progress) })
  if (progress >= 40) return t('header.progressRolling', { progress: String(progress) })
  if (progress > 0) return t('header.progressWarming', { progress: String(progress) })
  return t('header.progressStarted')
}
