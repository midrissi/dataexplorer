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
          'hover:bg-muted/60 focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none'
        )}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <ChevronRight
          className={cn(
            'text-muted-foreground duration-fast h-3 w-3 shrink-0 transition-transform',
            open && 'rotate-90'
          )}
          aria-hidden
        />
        <StatusGlyph status={step.status} />
        <span
          className={cn(
            'text-foreground min-w-0 flex-1 truncate',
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
            'h-4 shrink-0 px-1 text-[10px] font-normal',
            step.status === 'active' && 'border-primary/40 text-primary'
          )}
        >
          {statusLabel}
        </Badge>
      </button>
      {open ? (
        <div className="border-border/50 mb-1.5 ml-3 border-l px-2 pb-1">
          <ChatActivityStepDetails step={step} interactive={false} />
        </div>
      ) : null}
    </li>
  )
}

function StatusGlyph({ status }: { status: ChatActivityStep['status'] }) {
  if (status === 'active') {
    return <Loader2 className="text-primary h-3 w-3 shrink-0 animate-spin" aria-hidden />
  }
  if (status === 'error') {
    return <Wrench className="text-destructive h-3 w-3 shrink-0" aria-hidden />
  }
  return <Check className="text-muted-foreground h-3 w-3 shrink-0" aria-hidden />
}
