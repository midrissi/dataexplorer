import { Button, ClickToCopy, cn } from '@4d/ui'
import type { AssistantMessage } from '@4djs/assistant/core'
import { Copy, Loader2, RotateCcw } from 'lucide-react'
import { useTranslation } from '~/i18n'
import { ChatActivityTimeline } from './ChatActivityTimeline'
import { ChatMarkdown } from './ChatMarkdown'
import { ChatMessageWidgets } from './ChatMessageWidgets'
import { ChatReplySuggestions } from './ChatReplySuggestions'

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

  return (
    <div className="group relative space-y-2 border-border/80 border-l pl-2.5">
      {message.streaming && !message.content && steps.length === 0 ? (
        <div className="flex items-center gap-1.5 text-muted-foreground text-xs">
          <Loader2 className="h-3 w-3 animate-spin" />
          {t('assistant.chat.thinking')}
        </div>
      ) : null}
      {steps.length > 0 ? (
        <ChatActivityTimeline steps={steps} streaming={message.streaming} />
      ) : null}
      <ChatMessageWidgets steps={steps} />
      {message.content ? (
        <div className={cn('text-[13px] text-foreground', message.isError && 'text-destructive')}>
          <ChatMarkdown content={message.content} />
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
            className="inline-flex h-6 w-6 items-center justify-center rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground"
            tooltipLabel={t('assistant.chat.copy')}
            tooltipCopiedLabel={t('assistant.chat.copied')}
          >
            <Copy className="h-3 w-3" />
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
