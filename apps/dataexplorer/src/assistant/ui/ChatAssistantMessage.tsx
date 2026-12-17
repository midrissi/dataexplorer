import { Button, ClickToCopy, cn } from '@4d/ui'
import type { AssistantMessage } from '@4djs/assistant/core'
import { Copy, Loader2, RotateCcw } from 'lucide-react'
import { useTranslation } from '~/i18n'
import { ChatActivityTimeline } from './ChatActivityTimeline'
import { ChatMarkdown } from './ChatMarkdown'
import { ChatMessageWidgets } from './ChatMessageWidgets'
import { ChatReplySuggestions } from './ChatReplySuggestions'
import { isWidgetActivityStep } from './is-widget-activity-step'

export function ChatAssistantMessage({
  message,
  onRetry,
  retryLoading,
  onSuggestionSelect,
}: {
  message: AssistantMessage
  onRetry?: () => void
  retryLoading?: boolean
  onSuggestionSelect: (prompt: string) => void
}) {
  const { t } = useTranslation()
  const steps = message.activity ?? []
  const hasReplyBody = Boolean(message.content) || steps.some(isWidgetActivityStep)

  return (
    <div className="group relative space-y-2">
      {message.streaming && !message.content && steps.length === 0 ? (
        <div className="border-border/60 bg-muted/20 text-muted-foreground flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs">
          <Loader2 className="text-primary h-3.5 w-3.5 animate-spin" />
          {t('assistant.chat.thinking')}
        </div>
      ) : null}
      {steps.length > 0 ? (
        <ChatActivityTimeline steps={steps} streaming={message.streaming} />
      ) : null}
      {hasReplyBody ? (
        <div
          className={cn(
            'border-border/70 bg-card overflow-hidden rounded-md border px-3 py-2.5 shadow-xs',
            message.isError && 'border-destructive/40'
          )}
        >
          <ChatMessageWidgets steps={steps} />
          {message.content ? (
            <div
              className={cn('text-foreground text-[13px]', message.isError && 'text-destructive')}
            >
              <ChatMarkdown content={message.content} />
            </div>
          ) : null}
        </div>
      ) : null}
      {message.replySuggestions ? (
        <ChatReplySuggestions
          suggestions={message.replySuggestions}
          onSelect={onSuggestionSelect}
        />
      ) : null}
      <div className="flex items-center gap-1 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
        {message.content ? (
          <ClickToCopy
            value={message.content}
            className="text-muted-foreground hover:bg-muted hover:text-foreground inline-flex h-7 w-7 items-center justify-center rounded-sm"
            tooltipLabel={t('assistant.chat.copy')}
            tooltipCopiedLabel={t('assistant.chat.copied')}
          >
            <Copy className="h-3.5 w-3.5" />
          </ClickToCopy>
        ) : null}
        {onRetry ? (
          <Button
            type="button"
            size="iconXs"
            variant="ghost"
            disabled={retryLoading}
            onClick={onRetry}
            aria-label={t('assistant.chat.retry')}
          >
            {retryLoading ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <RotateCcw className="h-3 w-3" />
            )}
          </Button>
        ) : null}
      </div>
    </div>
  )
}
