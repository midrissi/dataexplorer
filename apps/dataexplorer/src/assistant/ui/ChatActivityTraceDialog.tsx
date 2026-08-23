import {
  Button,
  buttonVariants,
  ClickToCopy,
  cn,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  ScrollArea,
} from '@4d/ui'
import { useAssistantLabels } from '@4djs/assistant'
import { type ChatActivityStep, serializeChatActivityTrace } from '@4djs/assistant/core'
import { Braces, Copy } from 'lucide-react'
import { useMemo } from 'react'
import { useTranslation } from '~/i18n'
import { ChatActivityTraceDialogStep } from './ChatActivityTraceDialogStep'

export function ChatActivityTraceDialog({ steps }: { steps: ChatActivityStep[] }) {
  const { t } = useTranslation()
  const labels = useAssistantLabels()
  const trace = useMemo(() => serializeChatActivityTrace(steps, labels), [steps, labels])

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          type="button"
          size="iconXs"
          variant="ghost"
          aria-label={t('assistant.chat.traceFull')}
        >
          <Braces aria-hidden />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg gap-0 overflow-hidden p-0">
        <DialogHeader className="space-y-1 px-3 pt-3 pr-10 pb-2 text-left">
          <DialogTitle>{t('assistant.chat.traceFullTitle')}</DialogTitle>
          <DialogDescription className="text-xs">
            {t('assistant.chat.traceFullDescription')}
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="max-h-[min(70vh,32rem)] border-border border-y bg-muted/15">
          <ol className="divide-y divide-border/60 py-0.5">
            {steps.map((step) => (
              <ChatActivityTraceDialogStep key={step.id} step={step} />
            ))}
          </ol>
        </ScrollArea>
        <DialogFooter className="px-3 py-2 sm:justify-end">
          <ClickToCopy
            value={trace}
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'h-8 text-xs')}
            tooltipLabel={t('assistant.chat.traceCopy')}
            tooltipCopiedLabel={t('assistant.chat.copied')}
          >
            <Copy className="h-3.5 w-3.5" aria-hidden />
            {t('assistant.chat.traceCopy')}
          </ClickToCopy>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
