import { cn } from '@4d/ui'
import { useAssistantLabels } from '@4djs/assistant'
import { type ChatActivityStep, chatActivityStepLabel, stepHasDetails } from '@4djs/assistant/core'
import { Check, ChevronRight, Loader2, Wrench } from 'lucide-react'
import { isWaitingInteractiveStep } from './activity-expansion'
import { ChatActivityStepDetails } from './ChatActivityStepDetails'

export function ChatActivityStepRow({
  step,
  expanded,
  onToggle,
  interactive,
}: {
  step: ChatActivityStep
  expanded: boolean
  onToggle: () => void
  interactive: boolean
}) {
  const labels = useAssistantLabels()
  const expandable = stepHasDetails(step) || step.status === 'active'
  const waiting = isWaitingInteractiveStep(step)
  const label = chatActivityStepLabel(step, labels)

  return (
    <li>
      {expandable ? (
        <button
          type="button"
          className={cn(
            'flex min-h-7 w-full items-center gap-1 rounded-sm px-1 py-0 text-left text-xs leading-tight transition-colors',
            'text-muted-foreground hover:bg-muted/70 hover:text-foreground',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            waiting && 'bg-muted/40 text-foreground'
          )}
          aria-expanded={expanded}
          onClick={onToggle}
        >
          <ChevronRight
            className={cn(
              'h-3 w-3 shrink-0 transition-transform duration-fast',
              expanded && 'rotate-90'
            )}
            aria-hidden
          />
          <StepStatusIcon step={step} />
          <span className={cn('min-w-0 truncate', step.status === 'error' && 'text-destructive')}>
            {label}
          </span>
        </button>
      ) : (
        <div className="flex min-h-7 items-center gap-1 px-1 py-0 text-muted-foreground text-xs leading-tight">
          <span className="w-3 shrink-0" aria-hidden />
          <StepStatusIcon step={step} />
          <span className="truncate">{label}</span>
        </div>
      )}
      {expanded && expandable ? (
        <div className="mb-1 ml-3 border-border/60 border-l pl-2">
          <ChatActivityStepDetails step={step} interactive={interactive} />
        </div>
      ) : null}
    </li>
  )
}

function StepStatusIcon({ step }: { step: ChatActivityStep }) {
  if (step.status === 'active') {
    return <Loader2 className="h-3 w-3 shrink-0 animate-spin text-primary" aria-hidden />
  }
  if (step.status === 'error') {
    return <Wrench className="h-3 w-3 shrink-0 text-destructive" aria-hidden />
  }
  return <Check className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden />
}
