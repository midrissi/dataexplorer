import { Button } from '@4d/ui'
import { useTranslation } from '~/i18n'
import type { HostSuggestedPrompt } from './types'

export function ChatSuggestedPromptChips({
  prompts,
  disabled,
  onSelect,
}: {
  prompts: HostSuggestedPrompt[]
  disabled?: boolean
  onSelect: (prompt: string) => void
}) {
  const { t } = useTranslation()
  if (prompts.length === 0) return null

  return (
    <div className="flex flex-wrap gap-1">
      <span className="sr-only">{t('assistant.chat.suggestedReplies')}</span>
      {prompts.map((prompt) => (
        <Button
          key={prompt.id}
          type="button"
          size="sm"
          variant="outline"
          className="h-7 max-w-full truncate text-xs"
          disabled={disabled}
          title={prompt.hint}
          onClick={() => onSelect(prompt.prompt)}
        >
          {prompt.label}
        </Button>
      ))}
    </div>
  )
}
