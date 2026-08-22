import { Button } from '@4d/ui'
import type { ReplySuggestions } from '@4djs/assistant/core'
import { useTranslation } from '~/i18n'

export function ChatReplySuggestions({
  suggestions,
  onSelect,
}: {
  suggestions: ReplySuggestions
  onSelect: (prompt: string) => void
}) {
  const { t } = useTranslation()
  if (suggestions.suggestions.length === 0) return null

  return (
    <div className="mt-1.5 flex flex-wrap gap-1">
      <span className="sr-only">{t('assistant.chat.suggestedReplies')}</span>
      {suggestions.suggestions.map((label) => (
        <Button
          key={label}
          type="button"
          size="sm"
          variant="outline"
          className="h-7 text-xs"
          onClick={() => onSelect(label)}
        >
          {label}
        </Button>
      ))}
    </div>
  )
}
