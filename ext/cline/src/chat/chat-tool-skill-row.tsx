import { cn } from '@4d/ui'
import { BookOpen, CheckCircle2, ChevronDown, Loader2, XCircle } from 'lucide-react'
import type { ParsedSkillTool } from './chat-tool-parse'
import { ModelStepBadge } from './model-step-badge'
import { StepDuration } from './step-duration'
import { useToolRowOpen } from './use-tool-row-open'

export function ChatToolSkillRow({
  tool,
  done,
  failed,
  error,
  usingSkillLabel,
  skillRequestLabel,
  modelId,
  durationMs,
}: {
  tool: ParsedSkillTool
  done: boolean
  failed: boolean
  error?: string
  usingSkillLabel: string
  skillRequestLabel: string
  modelId?: string
  durationMs?: number
}) {
  const { open, setOpen } = useToolRowOpen(done)
  const title = tool.name || usingSkillLabel.replace('{name}', 'skill')
  const using = usingSkillLabel.replace('{name}', tool.name || 'skill')
  const preview = tool.args.replace(/\s+/g, ' ').trim()
  const errorText = error?.trim() ?? ''
  const inspectable = Boolean(preview || tool.description || errorText)

  return (
    <div
      className={cn(
        'overflow-hidden rounded-md border text-[11px]',
        failed
          ? 'border-destructive/40 bg-destructive/5'
          : done
            ? 'border-border/50 bg-muted/10'
            : 'border-primary/30 bg-primary/5'
      )}
    >
      <button
        type="button"
        className={cn(
          'flex w-full items-center gap-1.5 px-2 py-1 text-left',
          inspectable ? 'hover:bg-muted/40' : 'cursor-default'
        )}
        aria-expanded={inspectable ? open : undefined}
        disabled={!inspectable}
        onClick={() => {
          if (inspectable) setOpen((value) => !value)
        }}
      >
        {failed ? (
          <XCircle className="size-3.5 shrink-0 text-destructive" aria-hidden />
        ) : done ? (
          <CheckCircle2 className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
        ) : (
          <Loader2 className="size-3.5 shrink-0 animate-spin text-primary" aria-hidden />
        )}
        <span
          className={cn(
            'flex size-4 shrink-0 items-center justify-center rounded-[3px]',
            failed ? 'bg-destructive/15 text-destructive' : 'bg-primary/15 text-primary'
          )}
          aria-hidden
        >
          <BookOpen className="size-2.5" />
        </span>
        <span className="min-w-0 flex-1 truncate">
          <span className="font-medium text-foreground">{done || tool.name ? title : using}</span>
          {preview ? <span className="text-muted-foreground"> · {preview}</span> : null}
        </span>
        <ModelStepBadge modelId={modelId} />
        <StepDuration durationMs={durationMs} />
        {inspectable ? (
          <ChevronDown
            className={cn(
              'size-3.5 shrink-0 text-muted-foreground transition-transform',
              open && 'rotate-180'
            )}
            aria-hidden
          />
        ) : null}
      </button>
      {open && inspectable ? (
        <div className="space-y-1.5 border-border/40 border-t px-2 py-1.5">
          {tool.description ? (
            <p className="line-clamp-3 text-muted-foreground leading-relaxed">{tool.description}</p>
          ) : null}
          {preview ? (
            <div>
              <p className="mb-0.5 font-medium text-[10px] text-muted-foreground uppercase tracking-wide">
                {skillRequestLabel}
              </p>
              <p className="whitespace-pre-wrap break-words text-foreground leading-relaxed">
                {tool.args.trim()}
              </p>
            </div>
          ) : !done && !errorText ? (
            <p className="animate-pulse text-muted-foreground">{using}…</p>
          ) : null}
          {errorText ? (
            <p
              className="whitespace-pre-wrap break-words text-destructive leading-relaxed"
              role="alert"
            >
              {errorText}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
