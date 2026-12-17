import { cn } from '@4d/ui'
import type { AssistantMentionItem } from '@4djs/assistant/core'
import { useTranslation } from '~/i18n'

export function ComposerMentionMenu({
  items,
  selectedIndex,
  onSelect,
}: {
  items: AssistantMentionItem[]
  selectedIndex: number
  onSelect: (item: AssistantMentionItem) => void
}) {
  const { t } = useTranslation()
  if (items.length === 0) return null
  return (
    <div
      className="border-border bg-popover absolute right-0 bottom-full left-0 z-20 mb-1 max-h-48 overflow-auto rounded-md border p-1 shadow-md"
      role="listbox"
      aria-label={t('assistant.chat.mentions')}
    >
      {items.map((item, index) => (
        <button
          key={item.id}
          type="button"
          role="option"
          aria-selected={index === selectedIndex}
          className={cn(
            'flex w-full flex-col rounded-sm px-2 py-1.5 text-left text-sm',
            index === selectedIndex ? 'bg-muted' : 'hover:bg-muted/60'
          )}
          onMouseDown={(event) => {
            event.preventDefault()
            onSelect(item)
          }}
        >
          <span className="font-medium">@{item.id}</span>
          {item.label && item.label !== item.id ? (
            <span className="text-muted-foreground text-xs">{item.label}</span>
          ) : null}
        </button>
      ))}
    </div>
  )
}
