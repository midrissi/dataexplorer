import { Badge, cn } from '@4d/ui'
import { useAssistantLabels } from '@4djs/assistant'
import { type ChatActivityStep, chatActivityStepLabel } from '@4djs/assistant/core'
import { Check, ChevronRight, Loader2, Wrench } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from '~/i18n'
import { ChatActivityStepDetails } from './ChatActivityStepDetails'

export function ChatActivityTraceDialogStep({ step }: { step: ChatActivityStep }) {
  const { t } = useTranslation()
  const labels = useAssistantLabels()
  const [open, setOpen] = useState(false)
  const label = chatActivityStepLabel(step, labels)
  const statusLabel =
    step.status === 'error'
      ? t('assistant.chat.traceStatusError')
      : step.status === 'active'
        ? t('assistant.chat.traceStatusActive')
        : t('assistant.chat.traceStatusDone')

  return (
    <li>
      <button
        type="button"
        className={cn(
          'flex min-h-7 w-full items-center gap-1.5 px-2 py-0.5 text-left text-xs transition-colors',
          'hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
        )}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <ChevronRight
          className={cn(
            'h-3 w-3 shrink-0 text-muted-foreground transition-transform duration-fast',
            open && 'rotate-90'
          )}
          aria-hidden
        />
        <StatusGlyph status={step.status} />
        <span
          className={cn(
            'min-w-0 flex-1 truncate text-foreground',
            step.status === 'error' && 'text-destructive'
          )}
        >
          {label}
        </span>
        <Badge
          variant={
            step.status === 'error' ? 'destructive' : step.status === 'active' ? 'outline' : 'muted'
          }
          className={cn(
            'h-4 shrink-0 px-1 font-normal text-[10px]',
            step.status === 'active' && 'border-primary/40 text-primary'
          )}
        >
          {statusLabel}
        </Badge>
      </button>
      {open ? (
        <div className="mb-1.5 ml-3 border-border/50 border-l px-2 pb-1">
          <ChatActivityStepDetails step={step} interactive={false} />
        </div>
      ) : null}
    </li>
  )
}

function StatusGlyph({ status }: { status: ChatActivityStep['status'] }) {
  if (status === 'active') {
    return <Loader2 className="h-3 w-3 shrink-0 animate-spin text-primary" aria-hidden />
  }
  if (status === 'error') {
    return <Wrench className="h-3 w-3 shrink-0 text-destructive" aria-hidden />
  }
  return <Check className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden />
}
