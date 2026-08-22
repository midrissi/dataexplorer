import { cn } from '@4d/ui'
import { useAssistantLabels } from '@4djs/assistant'
import { type ChatActivityStep, chatActivityStepLabel } from '@4djs/assistant/core'
import { Loader2 } from 'lucide-react'
import { ChatInteractivePrompt } from './ChatInteractivePrompt'

export function ChatActivityTimeline({
  steps,
  streaming,
  interactive = true,
}: {
  steps: ChatActivityStep[]
  streaming?: boolean
  interactive?: boolean
}) {
  const labels = useAssistantLabels()
  if (steps.length === 0) return null

  return (
    <ol className="space-y-1 border-border/60 border-l pl-3">
      {steps.map((step) => (
        <li key={step.id} className="text-xs leading-snug">
          <div className="flex items-start gap-1.5 text-muted-foreground">
            {step.status === 'active' ? (
              <Loader2 className="mt-0.5 h-3 w-3 shrink-0 animate-spin text-primary" />
            ) : (
              <span
                className={cn(
                  'mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full',
                  step.status === 'error' ? 'bg-destructive' : 'bg-muted-foreground/50'
                )}
              />
            )}
            <span className={step.status === 'error' ? 'text-destructive' : undefined}>
              {chatActivityStepLabel(step, labels)}
            </span>
          </div>
          {interactive && step.status === 'active' && streaming ? (
            <ChatInteractivePrompt step={step} />
          ) : null}
        </li>
      ))}
    </ol>
  )
}
