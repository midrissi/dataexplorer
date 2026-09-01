import { cn, Markdown } from '@4d/ui'
import { ChevronDown, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ModelStepBadge } from './model-step-badge'
import { normalizeThinkingMarkdown } from './normalize-thinking-markdown'
import { StepDuration } from './step-duration'

export function ChatThinkingRow({
  text,
  streaming,
  label,
  modelId,
  durationMs,
}: {
  text: string
  streaming: boolean
  label: string
  modelId?: string
  durationMs?: number
}) {
  const [open, setOpen] = useState(false)
  const preview = text.replace(/\s+/g, ' ').replace(/\*+/g, '').trim()
  const expandable = Boolean(preview)
  const markdown = useMemo(() => normalizeThinkingMarkdown(text.trim()) || '…', [text])

  return (
    <div
      className={cn(
        'overflow-hidden rounded-md border text-[11px] transition-colors',
        streaming
          ? 'border-primary/35 bg-gradient-to-r from-primary/10 via-muted/20 to-muted/10'
          : 'border-border/50 bg-muted/15'
      )}
      aria-live={streaming ? 'polite' : undefined}
    >
      <button
        type="button"
        className={cn(
          'flex w-full items-center gap-1.5 px-2.5 py-1.5 text-left text-muted-foreground',
          expandable ? 'hover:text-foreground' : 'cursor-default'
        )}
        aria-expanded={expandable ? open : undefined}
        disabled={!expandable}
        onClick={() => {
          if (expandable) setOpen((value) => !value)
        }}
      >
        <span
          className={cn(
            'flex size-5 items-center justify-center rounded-full',
            streaming ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground'
          )}
        >
          <Sparkles className={cn('size-3', streaming && 'animate-pulse')} aria-hidden />
        </span>
        <span className={cn('font-medium', streaming && 'animate-pulse text-foreground')}>
          {label}
        </span>
        <ModelStepBadge modelId={modelId} />
        <StepDuration durationMs={durationMs} />
        {!open && preview ? (
          <span className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground/80">
            {preview}
          </span>
        ) : (
          <span className="flex-1" />
        )}
        {expandable ? (
          <ChevronDown
            className={cn(
              'size-3.5 shrink-0 transition-transform duration-200',
              open && 'rotate-180'
            )}
            aria-hidden
          />
        ) : null}
      </button>
      {open && expandable ? (
        <div className="max-h-52 overflow-auto border-border/40 border-t px-2.5 py-2">
          <Markdown
            density="compact"
            className="max-w-none text-[11px] text-muted-foreground leading-relaxed [&_p]:my-1.5 [&_pre]:text-[10px] [&_strong]:text-primary"
          >
            {markdown}
          </Markdown>
        </div>
      ) : null}
    </div>
  )
}
