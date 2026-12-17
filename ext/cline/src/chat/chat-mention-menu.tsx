import { cn } from '@4d/ui'
import { useEffect, useId } from 'react'

export function ChatMentionMenu({
  items,
  selectedIndex,
  emptyLabel,
  onSelect,
}: {
  items: Array<{ path: string; name: string }>
  selectedIndex: number
  emptyLabel: string
  onSelect: (item: { path: string; name: string }) => void
}) {
  const listboxId = useId()

  useEffect(() => {
    if (items.length === 0) return
    document
      .getElementById(`${listboxId}-option-${selectedIndex}`)
      ?.scrollIntoView({ block: 'nearest' })
  }, [items.length, listboxId, selectedIndex])

  if (items.length === 0) {
    return (
      <div className="border-border bg-popover text-muted-foreground absolute right-0 bottom-full left-0 z-20 mb-1 rounded-md border p-2 text-[11px] shadow-md">
        {emptyLabel}
      </div>
    )
  }

  return (
    <div
      id={listboxId}
      className="border-border bg-popover absolute right-0 bottom-full left-0 z-20 mb-1 max-h-48 overflow-auto rounded-md border p-1 shadow-md"
      role="listbox"
    >
      {items.map((item, index) => (
        <button
          key={item.path}
          id={`${listboxId}-option-${index}`}
          type="button"
          role="option"
          aria-selected={index === selectedIndex}
          className={cn(
            'flex w-full flex-col rounded-sm px-2 py-1.5 text-left text-[11px]',
            index === selectedIndex ? 'bg-muted' : 'hover:bg-muted/60'
          )}
          onMouseDown={(event) => {
            event.preventDefault()
            onSelect(item)
          }}
        >
          <span className="font-medium">@{item.name}</span>
          <span className="text-muted-foreground truncate text-[10px]">{item.path}</span>
        </button>
      ))}
    </div>
  )
}
