import {
  type ChatActivityStep,
  formatActivityJsonValue,
  isEmptyActivityJson,
  isInteractiveChatTool,
  summarizeActivityResult,
} from '@4djs/assistant/core'
import { useTranslation } from '~/i18n'
import { ChatActivityJsonBlock } from './ChatActivityJsonBlock'
import { ChatInteractivePrompt } from './ChatInteractivePrompt'
import { isWidgetActivityStep } from './is-widget-activity-step'

export function ChatActivityStepDetails({
  step,
  interactive,
}: {
  step: ChatActivityStep
  interactive: boolean
}) {
  const { t } = useTranslation()
  const isInteractive = isInteractiveChatTool(step.name)
  const isWaiting = isInteractive && step.status === 'active'

  if (isInteractive) {
    const formattedResult = step.error
      ? step.error
      : formatActivityJsonValue(summarizeActivityResult(step.result))

    return (
      <div className="space-y-2">
        {interactive && isWaiting ? <ChatInteractivePrompt step={step} /> : null}
        {formattedResult && step.status !== 'active' ? (
          <ChatActivityJsonBlock
            label={
              step.status === 'error'
                ? t('assistant.chat.traceError')
                : t('assistant.chat.traceResult')
            }
            value={step.error ?? summarizeActivityResult(step.result)}
            tone={step.status === 'error' ? 'error' : 'default'}
          />
        ) : null}
      </div>
    )
  }

  const showArgs = !isEmptyActivityJson(step.args)
  const isWidget = isWidgetActivityStep(step)
  const resultValue = step.error ?? summarizeActivityResult(step.result)
  const hasResult = step.error?.trim() || (step.result !== undefined && step.result !== null)

  return (
    <div className="space-y-2 pt-1">
      {isWidget ? (
        <p className="text-muted-foreground text-xs">{t('assistant.chat.traceWidgetHint')}</p>
      ) : null}
      {showArgs ? (
        <ChatActivityJsonBlock label={t('assistant.chat.traceArguments')} value={step.args} />
      ) : null}
      {step.status === 'active' ? (
        <p className="text-muted-foreground text-xs">{t('assistant.chat.traceRunning')}</p>
      ) : hasResult && !isWidget ? (
        <ChatActivityJsonBlock
          label={
            step.status === 'error'
              ? t('assistant.chat.traceError')
              : t('assistant.chat.traceResult')
          }
          value={resultValue}
          tone={step.status === 'error' ? 'error' : 'default'}
        />
      ) : null}
    </div>
  )
}
