import { cn } from '@4d/ui'
import type { ChatCommandSuggestion } from '@4djs/assistant/core'
import { useTranslation } from '~/i18n'

export function ComposerCommandMenu({
  commands,
  selectedIndex,
  onSelect,
}: {
  commands: ChatCommandSuggestion[]
  selectedIndex: number
  onSelect: (command: ChatCommandSuggestion) => void
}) {
  const { t } = useTranslation()
  if (commands.length === 0) return null
  return (
    <div
      className="absolute right-0 bottom-full left-0 z-20 mb-1 max-h-48 overflow-auto rounded-md border border-border bg-popover p-1 shadow-md"
      role="listbox"
      aria-label={t('assistant.chat.commands')}
    >
      {commands.map((command, index) => (
        <button
          key={command.name}
          type="button"
          role="option"
          aria-selected={index === selectedIndex}
          className={cn(
            'flex w-full flex-col rounded-sm px-2 py-1.5 text-left text-sm',
            index === selectedIndex ? 'bg-muted' : 'hover:bg-muted/60'
          )}
          onMouseDown={(event) => {
            event.preventDefault()
            onSelect(command)
          }}
        >
          <span className="font-medium">/{command.name}</span>
          <span className="text-muted-foreground text-xs">{command.description}</span>
        </button>
      ))}
    </div>
  )
}
