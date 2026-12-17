import { Badge, ClickToCopy, cn } from '@4d/ui'
import { useAssistantLabels } from '@4djs/assistant'
import { type ChatActivityStep, serializeChatActivityTrace } from '@4djs/assistant/core'
import { ChevronRight, Copy, ListTree } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from '~/i18n'
import {
  shouldOpenTracePanel,
  toggleExpandedStepId,
  waitingInteractiveStepId,
} from './activity-expansion'
import { ChatActivityStepRow } from './ChatActivityStepRow'
import { ChatActivityTraceDialog } from './ChatActivityTraceDialog'

export function ChatActivityTimeline({
  steps,
  streaming,
  interactive = true,
}: {
  steps: ChatActivityStep[]
  streaming?: boolean
  interactive?: boolean
}) {
  const { t } = useTranslation()
  const labels = useAssistantLabels()
  const [panelOpen, setPanelOpen] = useState(false)
  const [expandedStepId, setExpandedStepId] = useState<string | null>(null)
  const hasActiveStep = steps.some((step) => step.status === 'active')
  const trace = useMemo(() => serializeChatActivityTrace(steps, labels), [steps, labels])

  useEffect(() => {
    const waitingId = waitingInteractiveStepId(steps)
    if (waitingId) setExpandedStepId(waitingId)
    setPanelOpen((open) => shouldOpenTracePanel(steps, open))
  }, [steps])

  if (steps.length === 0) return null

  return (
    <div
      className="border-border/70 bg-muted/25 overflow-hidden rounded-md border"
      role="status"
      aria-live={streaming || hasActiveStep ? 'polite' : 'off'}
    >
      <div
        className={cn('flex items-center gap-0.5 pr-0.5', panelOpen && 'border-border/60 border-b')}
      >
        <button
          type="button"
          className="hover:bg-muted/70 focus-visible:ring-ring flex min-h-7 min-w-0 flex-1 items-center gap-1 rounded-sm px-1.5 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none"
          aria-expanded={panelOpen}
          onClick={() => setPanelOpen((open) => !open)}
        >
          <ChevronRight
            className={cn(
              'text-muted-foreground duration-fast h-3 w-3 shrink-0 transition-transform',
              panelOpen && 'rotate-90'
            )}
            aria-hidden
          />
          <ListTree className="text-muted-foreground h-3 w-3 shrink-0" aria-hidden />
          <span className="text-foreground text-xs font-medium">{t('assistant.chat.trace')}</span>
          <Badge variant="muted" className="h-4 px-1 text-[10px] font-normal">
            {steps.length}
          </Badge>
          {hasActiveStep ? (
            <Badge
              variant="outline"
              className="border-primary/40 text-primary h-4 px-1 text-[10px] font-normal"
            >
              {t('assistant.chat.traceLive')}
            </Badge>
          ) : null}
        </button>
        <ChatActivityTraceDialog steps={steps} />
        <ClickToCopy
          value={trace}
          className="text-muted-foreground hover:bg-muted hover:text-foreground inline-flex h-7 w-7 items-center justify-center rounded-sm"
          tooltipLabel={t('assistant.chat.traceCopy')}
          tooltipCopiedLabel={t('assistant.chat.copied')}
        >
          <Copy className="h-3 w-3" aria-hidden />
        </ClickToCopy>
      </div>
      {panelOpen ? (
        <ol className="px-1 py-0.5">
          {steps.map((step) => (
            <ChatActivityStepRow
              key={step.id}
              step={step}
              expanded={expandedStepId === step.id}
              onToggle={() =>
                setExpandedStepId((current) => toggleExpandedStepId(current, step.id))
              }
              interactive={interactive}
            />
          ))}
        </ol>
      ) : null}
    </div>
  )
}
