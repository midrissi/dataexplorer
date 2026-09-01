import { cn } from '@4d/ui'
import { CheckCircle2, ChevronDown, CircleHelp, Loader2, XCircle } from 'lucide-react'
import type { ParsedAskQuestionTool } from './chat-tool-parse'
import { ModelStepBadge } from './model-step-badge'
import { StepDuration } from './step-duration'
import { useToolRowOpen } from './use-tool-row-open'

export function ChatToolQuestionRow({
  tool,
  done,
  failed,
  error,
  answerLabel,
  modelId,
  durationMs,
}: {
  tool: ParsedAskQuestionTool
  done: boolean
  failed: boolean
  error?: string
  answerLabel: string
  modelId?: string
  durationMs?: number
}) {
  const { open, setOpen } = useToolRowOpen(done)
  // While waiting for ChatChoiceCard, keep this row compact — options live in the card.
  const hasDetails =
    Boolean(error?.trim()) || (done && (tool.options.length > 0 || Boolean(tool.answer)))

  return (
    <div
      className={cn(
        'rounded-md border text-[11px]',
        failed
          ? 'border-destructive/40 bg-destructive/5 text-foreground'
          : done
            ? 'border-border/50 bg-muted/10 text-foreground'
            : 'border-primary/30 bg-primary/5 text-foreground'
      )}
    >
      <button
        type="button"
        className={cn(
          'flex w-full items-start gap-1.5 px-2 py-1.5 text-left',
          hasDetails ? 'hover:bg-muted/40' : 'cursor-default'
        )}
        aria-expanded={hasDetails ? open : undefined}
        disabled={!hasDetails}
        onClick={() => {
          if (hasDetails) setOpen((value) => !value)
        }}
      >
        {failed ? (
          <XCircle className="mt-0.5 size-3 shrink-0 text-destructive" aria-hidden />
        ) : done ? (
          <CheckCircle2 className="mt-0.5 size-3 shrink-0 text-muted-foreground" aria-hidden />
        ) : (
          <Loader2 className="mt-0.5 size-3 shrink-0 animate-spin text-primary" aria-hidden />
        )}
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-1 font-medium">
            <CircleHelp className="size-3 shrink-0" aria-hidden />
            <span className="truncate">ask_question</span>
            <ModelStepBadge modelId={modelId} />
            <StepDuration durationMs={durationMs} />
          </p>
          {tool.question && (done || failed) ? (
            <p className="mt-0.5 line-clamp-2 text-muted-foreground leading-snug">
              {tool.question}
            </p>
          ) : null}
          {done && tool.answer && !open ? (
            <p className="mt-1 truncate text-foreground">
              <span className="text-muted-foreground">{answerLabel}: </span>
              {tool.answer}
            </p>
          ) : null}
        </div>
        {hasDetails ? (
          <ChevronDown
            className={cn(
              'mt-0.5 ml-auto size-3 shrink-0 transition-transform',
              open && 'rotate-180'
            )}
            aria-hidden
          />
        ) : null}
      </button>
      {open && hasDetails ? (
        <div className="space-y-2 border-border/40 border-t px-2 py-2">
          {tool.options.length > 0 ? (
            <ul className="space-y-1">
              {tool.options.map((option, index) => {
                const isAnswer = tool.answer === option
                return (
                  <li
                    key={option}
                    className={cn(
                      'flex items-start gap-2 rounded-md border px-2 py-1.5 leading-snug',
                      isAnswer
                        ? 'border-primary/40 bg-primary/10 text-foreground'
                        : 'border-border/60 bg-background/60 text-muted-foreground'
                    )}
                  >
                    <span
                      className={cn(
                        'mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-sm border font-mono text-[9px] tabular-nums',
                        isAnswer
                          ? 'border-primary/45 bg-primary/15 text-primary'
                          : 'border-border/70 bg-muted/40'
                      )}
                      aria-hidden
                    >
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1">{option}</span>
                    {isAnswer ? (
                      <CheckCircle2 className="mt-0.5 size-3 shrink-0 text-primary" aria-hidden />
                    ) : null}
                  </li>
                )
              })}
            </ul>
          ) : null}
          {tool.answer && !tool.options.includes(tool.answer) ? (
            <p className="rounded-md border border-primary/30 bg-primary/10 px-2 py-1.5 leading-snug">
              <span className="text-muted-foreground">{answerLabel}: </span>
              {tool.answer}
            </p>
          ) : null}
          {error?.trim() ? (
            <pre className="max-h-32 overflow-auto whitespace-pre-wrap break-all rounded-sm bg-background/60 p-1.5 font-mono text-destructive leading-relaxed">
              {error}
            </pre>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
