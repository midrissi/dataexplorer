import { cn } from '@4d/ui'
import type { GitCommitEntry } from './git-types'
import { formatCommitWhen, type HistoryGraphLayout } from './history-graph'

const LANE_COLORS = [
  'bg-primary',
  'bg-success',
  'bg-warning',
  'bg-destructive',
  'bg-primary/70',
  'bg-success/70',
  'bg-warning/70',
  'bg-destructive/70',
] as const

const LANE_LINE_COLORS = [
  'bg-primary/40',
  'bg-success/40',
  'bg-warning/40',
  'bg-destructive/40',
  'bg-primary/30',
  'bg-success/30',
  'bg-warning/30',
  'bg-destructive/30',
] as const

export function HistoryCommitRow({
  commit,
  selected,
  layout,
  onSelect,
}: {
  commit: GitCommitEntry
  selected: boolean
  layout: HistoryGraphLayout
  onSelect: () => void
}) {
  const lane = layout.laneByHash.get(commit.hash) ?? 0
  const graphWidth = layout.laneCount * layout.laneWidth

  return (
    <button
      type="button"
      className={cn(
        'group flex w-full min-w-0 items-center gap-2 border-border/50 border-b px-2 py-1.5 text-left',
        'outline-none transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
        selected && 'bg-primary/10 hover:bg-primary/15'
      )}
      aria-current={selected ? 'true' : undefined}
      onClick={onSelect}
    >
      <span
        className="relative h-5 shrink-0"
        style={{ width: graphWidth }}
        aria-hidden
      >
        {commit.parents.map((parent) => {
          const parentLane = layout.laneByHash.get(parent) ?? lane
          const left = Math.min(lane, parentLane) * layout.laneWidth + layout.laneWidth / 2
          const width = Math.max(2, Math.abs(lane - parentLane) * layout.laneWidth)
          return (
            <span
              key={`${commit.hash}-${parent}`}
              className={cn(
                'absolute top-1/2 h-0.5 -translate-y-1/2 rounded-full',
                LANE_LINE_COLORS[parentLane % LANE_LINE_COLORS.length]
              )}
              style={{ left, width }}
            />
          )
        })}
        <span
          className={cn(
            'absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-background',
            LANE_COLORS[lane % LANE_COLORS.length],
            selected && 'ring-primary/30'
          )}
          style={{ left: lane * layout.laneWidth + layout.laneWidth / 2 }}
        />
      </span>

      <span className="w-14 shrink-0 font-mono text-[10px] text-muted-foreground tabular-nums">
        {commit.shortHash}
      </span>

      <span className="min-w-0 flex-1 truncate text-xs">
        <span className={cn('font-medium', selected ? 'text-foreground' : 'text-foreground/90')}>
          {commit.subject || '(no subject)'}
        </span>
      </span>

      <span className="hidden max-w-[7rem] shrink-0 truncate text-[10px] text-muted-foreground md:inline">
        {commit.author}
      </span>
      <span className="hidden w-[4.5rem] shrink-0 text-right text-[10px] text-muted-foreground tabular-nums lg:inline">
        {formatCommitWhen(commit.date)}
      </span>
    </button>
  )
}
