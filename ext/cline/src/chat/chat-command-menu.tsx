import { cn } from '@4d/ui'
import { useEffect, useId } from 'react'
import type { SlashCommandSuggestion } from './chat-composer-commands'

export function ChatCommandMenu({
  commands,
  selectedIndex,
  commandsLabel,
  skillsLabel,
  emptyLabel,
  onSelect,
}: {
  commands: SlashCommandSuggestion[]
  selectedIndex: number
  commandsLabel: string
  skillsLabel: string
  emptyLabel: string
  onSelect: (command: SlashCommandSuggestion) => void
}) {
  const listboxId = useId()

  useEffect(() => {
    if (commands.length === 0) return
    document
      .getElementById(`${listboxId}-option-${selectedIndex}`)
      ?.scrollIntoView({ block: 'nearest' })
  }, [commands.length, listboxId, selectedIndex])

  if (commands.length === 0) {
    return (
      <div className="absolute right-0 bottom-full left-0 z-20 mb-1 rounded-md border border-border bg-popover p-2 text-[11px] text-muted-foreground shadow-md">
        {emptyLabel}
      </div>
    )
  }

  const locals = commands.filter((command) => command.kind === 'local')
  const skills = commands.filter((command) => command.kind === 'skill')
  let index = 0

  const renderSection = (title: string, items: SlashCommandSuggestion[]) => {
    if (items.length === 0) return null
    const section = (
      <div key={title}>
        <p className="px-2 py-1 font-medium text-[10px] text-muted-foreground">{title}</p>
        {items.map((command) => {
          const currentIndex = index
          index += 1
          return (
            <button
              key={`${command.kind}-${command.name}`}
              id={`${listboxId}-option-${currentIndex}`}
              type="button"
              role="option"
              aria-selected={currentIndex === selectedIndex}
              className={cn(
                'flex w-full flex-col rounded-sm px-2 py-1.5 text-left text-[11px]',
                currentIndex === selectedIndex ? 'bg-muted' : 'hover:bg-muted/60'
              )}
              onMouseDown={(event) => {
                event.preventDefault()
                onSelect(command)
              }}
            >
              <span className="font-medium">/{command.name}</span>
              <span className="truncate text-[10px] text-muted-foreground">
                {command.description}
              </span>
            </button>
          )
        })}
      </div>
    )
    return section
  }

  return (
    <div
      id={listboxId}
      className="absolute right-0 bottom-full left-0 z-20 mb-1 max-h-48 overflow-auto rounded-md border border-border bg-popover p-1 shadow-md"
      role="listbox"
    >
      {renderSection(commandsLabel, locals)}
      {renderSection(skillsLabel, skills)}
    </div>
  )
}
