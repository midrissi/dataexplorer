import { cn } from '@4d/ui'
import { ChevronRight } from 'lucide-react'
import { memo, useState } from 'react'
import { useIdeTranslation } from '../i18n/provider'
import type { OutputDisplayLine, OutputLine } from '../services/output-channel-service'
import { formatOutputTimestamp } from '../services/output-format'
import { OutputJsonTree } from './output-json-tree'
import { OutputLineIcon } from './output-line-icon'

/** Shared grid: expand gutter | kind icon | message | timestamp */
const ROW_GRID =
  'grid h-5 grid-cols-[0.625rem_0.625rem_minmax(0,1fr)_auto] items-center gap-x-0.5 px-1.5 leading-snug'

/** Payload aligns with message column — no extra chrome. */
const PAYLOAD_INDENT = 'pb-0.5 pl-[1.625rem] pr-1.5'

export const OutputLogRow = memo(function OutputLogRow({
  line,
  isLast,
  showChannel,
}: {
  line: OutputLine | OutputDisplayLine
  isLast: boolean
  showChannel?: boolean
}) {
  const { t } = useIdeTranslation()
  const [open, setOpen] = useState(false)
  const hasPayload = line.payload !== undefined
  const channelName = showChannel && 'channelName' in line ? line.channelName : null

  const toggle = () => {
    if (!hasPayload) return
    setOpen((current) => !current)
  }

  return (
    <div
      className={cn(
        'border-border/40 border-b font-mono text-[11px] leading-snug',
        line.kind === 'error' && 'bg-destructive/5',
        line.kind === 'warn' && 'bg-amber-500/5',
        isLast && !open && 'border-b-0'
      )}
    >
      <div
        className={cn(
          ROW_GRID,
          'group/entry hover:bg-muted/50',
          hasPayload && 'cursor-pointer',
          line.kind === 'error' && 'hover:bg-destructive/10',
          line.kind === 'warn' && 'hover:bg-amber-500/10'
        )}
        {...(hasPayload
          ? {
              role: 'button' as const,
              tabIndex: 0,
              'aria-expanded': open,
              onClick: toggle,
              onKeyDown: (event: React.KeyboardEvent<HTMLDivElement>) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  toggle()
                }
              },
            }
          : {})}
      >
        <span className="flex size-2.5 items-center justify-center">
          {hasPayload ? (
            <ChevronRight
              className={cn(
                'size-2.5 text-muted-foreground transition-transform duration-150',
                open && 'rotate-90'
              )}
              aria-hidden
            />
          ) : null}
        </span>
        <span className="flex size-2.5 items-center justify-center" aria-hidden>
          <OutputLineIcon kind={line.kind} />
        </span>
        <span className="min-w-0 select-text truncate">
          {channelName ? (
            <span className="mr-1.5 text-muted-foreground" title={channelName}>
              [{channelName}]
            </span>
          ) : null}
          {line.text}
        </span>
        <time
          dateTime={new Date(line.timestamp).toISOString()}
          className="text-[10px] text-muted-foreground tabular-nums"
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
