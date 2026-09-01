import { configurationStore } from '@4d/ide-host'
import { cn, Input, Popover, PopoverContent, PopoverTrigger } from '@4d/ui'
import { Check, ChevronsUpDown, Search } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { EXT_ID } from '../manifest'
import { readClineConfig } from '../runtime-state'
import { MODEL_SUGGESTIONS } from './chat-types'

export function ChatModelSelect({
  label,
  searchPlaceholder,
}: {
  label: string
  searchPlaceholder: string
}) {
  const config = readClineConfig()
  const [value, setValue] = useState(config.model)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const searchRef = useRef<HTMLInputElement>(null)
  const listboxId = useId()

  useEffect(() => {
    return configurationStore.onDidChangeConfiguration((event) => {
      if (event.key === `${EXT_ID}.model` || event.key === `${EXT_ID}.provider`) {
        setValue(readClineConfig().model)
      }
    })
  }, [])

  const models = MODEL_SUGGESTIONS[config.provider] ?? MODEL_SUGGESTIONS.anthropic ?? []
  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase()
    const base = models.includes(value) ? models : [value, ...models]
    const unique = [...new Set(base.filter(Boolean))]
    if (!q) return unique
    return unique.filter((model) => model.toLowerCase().includes(q))
  }, [models, query, value])

  useEffect(() => {
    if (!open || suggestions.length === 0) return
    document
      .getElementById(`${listboxId}-option-${activeIndex}`)
      ?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex, listboxId, open, suggestions.length])

  function commit(next: string) {
    const trimmed = next.trim()
    if (!trimmed) return
    setValue(trimmed)
    void configurationStore.update(`${EXT_ID}.model`, trimmed, 'user')
    setOpen(false)
    setQuery('')
  }

  const activeOptionId = suggestions.length > 0 ? `${listboxId}-option-${activeIndex}` : undefined

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) {
          setQuery('')
          const selectedIndex = suggestions.indexOf(value)
          setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0)
        }
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-label={label}
          className={cn(
            'inline-flex h-7 min-w-0 max-w-[9rem] items-center gap-1 rounded-sm px-1.5',
            'text-[11px] text-muted-foreground hover:bg-accent hover:text-accent-foreground',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
          )}
        >
          <span className="min-w-0 truncate">{value || label}</span>
          <ChevronsUpDown className="size-3 shrink-0 opacity-60" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-64 p-1.5"
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          searchRef.current?.focus()
        }}
      >
        <div className="relative mb-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            ref={searchRef}
            value={query}
            placeholder={searchPlaceholder}
            className="h-7 pl-7 text-xs"
            role="combobox"
            aria-controls={listboxId}
            aria-activedescendant={activeOptionId}
            onChange={(event) => {
              setQuery(event.target.value)
              setActiveIndex(0)
            }}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown') {
                event.preventDefault()
                setActiveIndex((index) => Math.min(index + 1, Math.max(suggestions.length - 1, 0)))
              } else if (event.key === 'ArrowUp') {
                event.preventDefault()
                setActiveIndex((index) => Math.max(index - 1, 0))
              } else if (event.key === 'Enter') {
                event.preventDefault()
                const pick = suggestions[activeIndex] ?? query
                if (pick) commit(pick)
              }
            }}
          />
        </div>
        <ul id={listboxId} className="max-h-48 overflow-auto">
          {suggestions.map((model, index) => (
            <li key={model}>
              <button
                type="button"
                id={`${listboxId}-option-${index}`}
                role="option"
                aria-selected={index === activeIndex}
                className={cn(
                  'flex w-full items-center gap-1.5 rounded-sm px-2 py-1.5 text-left text-xs',
                  index === activeIndex ? 'bg-muted' : 'hover:bg-muted/60'
                )}
                onMouseDown={(event) => {
                  event.preventDefault()
                  commit(model)
                }}
              >
                <Check
                  className={cn('size-3 shrink-0', model === value ? 'opacity-100' : 'opacity-0')}
                  aria-hidden
                />
                <span className="truncate">{model}</span>
              </button>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  )
}
