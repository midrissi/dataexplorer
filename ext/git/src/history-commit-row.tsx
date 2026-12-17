import { Button, cn } from '@4d/ui'
import { FileDiff, FileText, GitCommitHorizontal } from 'lucide-react'
import type { GitCommitEntry } from './git-types'
import { formatCommitWhen, type HistoryGraphLayout } from './history-graph'
import { useGitT } from './use-git-t'

/** Row chrome height for list virtualization (graph SVG stays 22px). */
export const HISTORY_COMMIT_ROW_HEIGHT_PX = 28
const ROW_H = 22
const NODE_R = 3
const MERGE_R = 4.5

const LANE_STROKE = [
  'var(--primary)',
  'var(--warning)',
  'var(--success)',
  'var(--destructive)',
  'color-mix(in oklab, var(--primary) 75%, white)',
  'color-mix(in oklab, var(--warning) 75%, white)',
  'color-mix(in oklab, var(--success) 75%, white)',
  'color-mix(in oklab, var(--destructive) 75%, white)',
] as const

function laneColor(lane: number): string {
  return LANE_STROKE[lane % LANE_STROKE.length] ?? LANE_STROKE[0]
}

/** Cross-lane edges take the branch (higher) lane’s color — fork and rejoin stay orange. */
function linkColor(fromLane: number, toLane: number): string {
  return laneColor(Math.max(fromLane, toLane))
}

export function HistoryCommitRow({
  commit,
  selected,
  layout,
  onSelect,
  onOpen,
  onOpenFileAtCommit,
  onViewInCommits,
}: {
  commit: GitCommitEntry
  selected: boolean
  layout: HistoryGraphLayout
  onSelect: () => void
  /** Open this commit’s file diff (File Changes). */
  onOpen?: () => void
  /** Open the file contents as they were at this commit. */
  onOpenFileAtCommit?: () => void
  /** Switch to the Commits tab and highlight this commit. */
  onViewInCommits?: () => void
}) {
  const t = useGitT()
  const row = layout.rowsByHash.get(commit.hash)
  const lane = row?.lane ?? layout.laneByHash.get(commit.hash) ?? 0
  const throughLanes = row?.throughLanes ?? []
  const parentLanes = row?.parentLanes ?? []
  const hasIncoming = row?.hasIncoming ?? false
  const isMerge = parentLanes.length > 1
  const sameLaneParent = parentLanes.includes(lane)
  const graphWidth = Math.max(layout.laneWidth, layout.laneCount * layout.laneWidth)
  const midY = ROW_H / 2
  const cx = (laneIndex: number) => laneIndex * layout.laneWidth + layout.laneWidth / 2
  const color = laneColor(lane)
  const showActions = Boolean(onOpen || onOpenFileAtCommit || onViewInCommits)

  return (
    <div
      id={`git-commit-${commit.hash}`}
      data-commit-hash={commit.hash}
      role="option"
      aria-selected={selected}
      tabIndex={-1}
      className={cn(
        'group border-border/40 flex w-full min-w-0 items-center gap-0.5 border-b pr-1',
        selected && 'bg-primary/10'
      )}
    >
      <button
        type="button"
        tabIndex={-1}
        className={cn(
          'flex min-w-0 flex-1 items-center gap-1.5 px-1.5 text-left',
          'hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:ring-ring transition-colors outline-none focus-visible:ring-2 focus-visible:ring-inset',
          selected && 'hover:bg-primary/15'
        )}
        onClick={onSelect}
        onDoubleClick={() => onOpen?.()}
      >
        <svg
          className="shrink-0 overflow-visible"
          width={graphWidth}
          height={ROW_H}
          viewBox={`0 0 ${graphWidth} ${ROW_H}`}
          role="presentation"
          focusable="false"
          aria-hidden
        >
          {throughLanes.map((throughLane) => (
            <line
              key={`through-${commit.hash}-${throughLane}`}
              x1={cx(throughLane)}
              y1={0}
              x2={cx(throughLane)}
              y2={ROW_H}
              stroke={laneColor(throughLane)}
              strokeWidth={1.5}
              // Side through-lanes stay dashed (pass-by, e.g. orange at edf34bd);
              // main-lane through-lines stay solid so the trunk reads continuous.
              strokeDasharray={throughLane === 0 ? undefined : '2.5 2'}
            />
          ))}

          {/* Continuous vertical on this commit’s lane when it continues on the same lane. */}
          {hasIncoming && sameLaneParent ? (
            <line x1={cx(lane)} y1={0} x2={cx(lane)} y2={ROW_H} stroke={color} strokeWidth={1.5} />
          ) : (
            <>
              {hasIncoming ? (
                <line
                  x1={cx(lane)}
                  y1={0}
                  x2={cx(lane)}
                  y2={midY}
                  stroke={color}
                  strokeWidth={1.5}
                />
              ) : null}
              {sameLaneParent ? (
                <line
                  x1={cx(lane)}
                  y1={midY}
                  x2={cx(lane)}
                  y2={ROW_H}
                  stroke={color}
                  strokeWidth={1.5}
                />
              ) : null}
            </>
          )}

          {parentLanes.map((parentLane) => {
            if (parentLane === lane) return null
            const x0 = cx(lane)
            const x1 = cx(parentLane)
            // Downward elbow: works for fork (→) and rejoin (←)
            return (
              <path
                key={`link-${commit.hash}-${parentLane}`}
                d={`M ${x0} ${midY} C ${x0} ${ROW_H}, ${x1} ${midY}, ${x1} ${ROW_H}`}
                fill="none"
                stroke={linkColor(lane, parentLane)}
                strokeWidth={1.5}
              />
            )
          })}

          {isMerge ? (
            <>
              <circle
                cx={cx(lane)}
                cy={midY}
                r={MERGE_R}
                fill="var(--background)"
                stroke={color}
                strokeWidth={1.5}
              />
              <circle cx={cx(lane)} cy={midY} r={NODE_R - 0.5} fill={color} />
            </>
          ) : (
            <circle
              cx={cx(lane)}
              cy={midY}
              r={NODE_R}
              fill={color}
              stroke="var(--background)"
              strokeWidth={1.25}
            />
          )}
        </svg>

        <span className="text-muted-foreground w-12 shrink-0 font-mono text-[10px] tabular-nums">
          {commit.shortHash}
        </span>

        <span className="min-w-0 flex-1 truncate text-[11px] leading-snug">
          <span className={cn(selected ? 'text-foreground font-medium' : 'text-foreground/90')}>
            {commit.subject || '(no subject)'}
          </span>
        </span>

        <span className="text-muted-foreground hidden max-w-[6.5rem] shrink-0 truncate text-[10px] md:inline">
          {commit.author}
        </span>
        <span className="text-muted-foreground hidden w-[4.75rem] shrink-0 text-right text-[10px] whitespace-nowrap tabular-nums lg:inline">
          {formatCommitWhen(commit.date, Date.now(), t)}
        </span>
      </button>

      {showActions ? (
        <div className="flex shrink-0 items-center gap-0.5 pl-0.5">
          {onViewInCommits ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={cn(
                'text-muted-foreground hover:text-foreground size-6 shrink-0',
                selected && 'text-foreground'
              )}
              title={t('ui.viewInCommits')}
              aria-label={t('ui.viewInCommits')}
              onClick={(event) => {
                event.stopPropagation()
                onViewInCommits()
              }}
            >
              <GitCommitHorizontal className="size-3.5" aria-hidden />
            </Button>
          ) : null}
          {onOpen ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={cn(
                'text-muted-foreground hover:text-foreground size-6 shrink-0',
                selected && 'text-foreground'
              )}
              title={t('ui.openChanges')}
              aria-label={t('ui.openChanges')}
              onClick={(event) => {
                event.stopPropagation()
                onOpen()
              }}
            >
              <FileDiff className="size-3.5" aria-hidden />
            </Button>
          ) : null}
          {onOpenFileAtCommit ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={cn(
                'text-muted-foreground hover:text-foreground size-6 shrink-0',
                selected && 'text-foreground'
              )}
              title={t('ui.openFileAtCommit')}
              aria-label={t('ui.openFileAtCommit')}
              onClick={(event) => {
                event.stopPropagation()
                onOpenFileAtCommit()
              }}
            >
              <FileText className="size-3.5" aria-hidden />
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
