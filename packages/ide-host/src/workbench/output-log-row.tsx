import { cn } from '@4d/ui'
import { ChevronRight } from 'lucide-react'
import { type KeyboardEvent, type MouseEvent, memo, useState } from 'react'
import { useIdeTranslation } from '../i18n/provider'
import type { OutputDisplayLine, OutputLine } from '../services/output-channel-service'
import { formatOutputLineSize, formatOutputTimestamp } from '../services/output-format'
import { OutputJsonTree } from './output-json-tree'
import { OutputLineIcon } from './output-line-icon'

/** Shared grid: expand gutter | kind icon | message (+ size tag) | timestamp */
const ROW_GRID =
  'grid h-5 grid-cols-[0.625rem_0.625rem_minmax(0,1fr)_auto] items-center gap-x-1.5 px-1.5 leading-snug'

/** Payload aligns with message column — no extra chrome. */
const PAYLOAD_INDENT = 'pb-0.5 pl-[1.625rem] pr-1.5'

export const OutputLogRow = memo(function OutputLogRow({
  line,
  isLast,
  showChannel,
  selected,
  onSelect,
  onContextMenu,
}: {
  line: OutputLine | OutputDisplayLine
  isLast: boolean
  showChannel?: boolean
  selected?: boolean
  onSelect?: (event: { shiftKey: boolean; metaKey: boolean; ctrlKey: boolean }) => void
  onContextMenu?: (event: MouseEvent) => void
}) {
  const { t } = useIdeTranslation()
  const [open, setOpen] = useState(false)
  const hasPayload = line.payload !== undefined
  const channelName = showChannel && 'channelName' in line ? line.channelName : null
  const sizeLabel = formatOutputLineSize(line)

  const toggle = (event: MouseEvent | KeyboardEvent) => {
    event.stopPropagation()
    if (!hasPayload) return
    setOpen((current) => !current)
  }

  return (
    <div
      role="option"
      aria-selected={selected === true}
      tabIndex={-1}
      data-output-line=""
      className={cn(
        'border-border/40 border-b font-mono text-[11px] leading-snug outline-none',
        line.kind === 'error' && 'bg-destructive/5',
        line.kind === 'warn' && 'bg-amber-500/5',
        selected && 'bg-primary/15',
        isLast && !open && 'border-b-0'
      )}
      data-selected={selected ? 'true' : undefined}
      onMouseDown={(event) => {
        // Preserve shift/meta range selection; avoid text-drag stealing the gesture.
        if (event.shiftKey || event.metaKey || event.ctrlKey) event.preventDefault()
      }}
      onClick={(event) => onSelect?.(event)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onSelect?.(event)
        }
      }}
      onContextMenu={onContextMenu}
    >
      <div
        className={cn(
          ROW_GRID,
          'group/entry cursor-default hover:bg-muted/50',
          selected && 'hover:bg-primary/20',
          line.kind === 'error' && !selected && 'hover:bg-destructive/10',
          line.kind === 'warn' && !selected && 'hover:bg-amber-500/10'
        )}
      >
        <span className="flex size-2.5 items-center justify-center">
          {hasPayload ? (
            <button
              type="button"
              className="flex size-2.5 items-center justify-center rounded-sm text-muted-foreground hover:text-foreground"
              aria-expanded={open}
              aria-label={t('output.payload')}
              onClick={toggle}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  toggle(event)
                }
              }}
            >
              <ChevronRight
                className={cn('size-2.5 transition-transform duration-150', open && 'rotate-90')}
                aria-hidden
              />
            </button>
          ) : null}
        </span>
        <span className="flex size-2.5 items-center justify-center" aria-hidden>
          <OutputLineIcon kind={line.kind} />
        </span>
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="min-w-0 select-text truncate">
            {channelName ? (
              <span className="mr-1.5 text-muted-foreground" title={channelName}>
                [{channelName}]
              </span>
            ) : null}
            {line.text}
          </span>
          <span
            className="shrink-0 rounded bg-muted/80 px-1.5 py-px text-[10px] text-muted-foreground tabular-nums"
            title={t('output.entrySize', { size: sizeLabel })}
          >
            {sizeLabel}
          </span>
        </span>
        <time
          dateTime={new Date(line.timestamp).toISOString()}
          className="shrink-0 text-[10px] text-muted-foreground tabular-nums"
        >
          {formatOutputTimestamp(line.timestamp)}
        </time>
      </div>
      {open && hasPayload ? (
        <section className={PAYLOAD_INDENT} aria-label={t('output.payload')}>
          <OutputJsonTree value={line.payload} />
        </section>
      ) : null}
    </div>
  )
})
