import { configurationStore } from '@4d/ide-host'
import { cn, Input, Popover, PopoverContent, PopoverTrigger } from '@4d/ui'
import { Check, ChevronsUpDown, Search, Sparkles } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { EXT_ID } from '../manifest'
import { readClineConfig } from '../runtime-state'
import { MODEL_SUGGESTIONS } from './chat-types'
import { AUTO_MODEL_VALUE, shortModelLabel } from './model-label'

type PickerOption = { value: string; label: string; hint?: string }

export function ChatModelSelect({
  label,
  searchPlaceholder,
  autoLabel,
  autoDescription,
}: {
  label: string
  searchPlaceholder: string
  autoLabel: string
  autoDescription: string
}) {
  const config = readClineConfig()
  const [routing, setRouting] = useState(config.routing)
  const [model, setModel] = useState(config.model)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const searchRef = useRef<HTMLInputElement>(null)
  const listboxId = useId()

  useEffect(() => {
    return configurationStore.onDidChangeConfiguration((event) => {
      if (
        event.key === `${EXT_ID}.model` ||
        event.key === `${EXT_ID}.provider` ||
        event.key === `${EXT_ID}.routing`
      ) {
        const next = readClineConfig()
        setRouting(next.routing)
        setModel(next.model)
      }
    })
  }, [])

  const selectedValue = routing === 'auto' ? AUTO_MODEL_VALUE : model
  const displayLabel =
    selectedValue === AUTO_MODEL_VALUE ? autoLabel : shortModelLabel(model) || model || label

  const models = MODEL_SUGGESTIONS[config.provider] ?? MODEL_SUGGESTIONS.anthropic ?? []
  const options = useMemo(() => {
    const q = query.trim().toLowerCase()
    const modelOptions: PickerOption[] = [...new Set([model, ...models].filter(Boolean))].map(
      (id) => ({
        value: id,
        label: id,
        hint: shortModelLabel(id),
      })
    )
    const autoOption: PickerOption = {
      value: AUTO_MODEL_VALUE,
      label: autoLabel,
      hint: autoDescription,
    }
    const all = [autoOption, ...modelOptions]
    if (!q) return all
    return all.filter(
      (option) =>
        option.value.toLowerCase().includes(q) ||
        option.label.toLowerCase().includes(q) ||
        (option.hint?.toLowerCase().includes(q) ?? false)
    )
  }, [autoDescription, autoLabel, model, models, query])

  useEffect(() => {
    if (!open || options.length === 0) return
    document
      .getElementById(`${listboxId}-option-${activeIndex}`)
      ?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex, listboxId, open, options.length])

  function commit(next: string) {
    const trimmed = next.trim()
    if (!trimmed) return
    if (trimmed === AUTO_MODEL_VALUE) {
      setRouting('auto')
      void configurationStore.update(`${EXT_ID}.routing`, 'auto', 'user')
    } else {
      setRouting('fixed')
      setModel(trimmed)
      void configurationStore.update(`${EXT_ID}.model`, trimmed, 'user')
      void configurationStore.update(`${EXT_ID}.routing`, 'fixed', 'user')
    }
    setOpen(false)
    setQuery('')
  }

  const activeOptionId = options.length > 0 ? `${listboxId}-option-${activeIndex}` : undefined

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) {
          setQuery('')
          const selectedIndex = options.findIndex((option) => option.value === selectedValue)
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
          {selectedValue === AUTO_MODEL_VALUE ? (
            <Sparkles className="size-3 shrink-0 opacity-70" aria-hidden />
          ) : null}
          <span className="min-w-0 truncate">{displayLabel}</span>
          <ChevronsUpDown className="size-3 shrink-0 opacity-60" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-72 p-1.5"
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
                setActiveIndex((index) => Math.min(index + 1, Math.max(options.length - 1, 0)))
              } else if (event.key === 'ArrowUp') {
                event.preventDefault()
                setActiveIndex((index) => Math.max(index - 1, 0))
              } else if (event.key === 'Enter') {
                event.preventDefault()
                const pick = options[activeIndex]?.value ?? query
                if (pick) commit(pick)
              }
            }}
          />
        </div>
        <ul id={listboxId} className="max-h-52 overflow-auto">
          {options.map((option, index) => (
            <li key={option.value}>
              <button
                type="button"
                id={`${listboxId}-option-${index}`}
                role="option"
                aria-selected={index === activeIndex}
                className={cn(
                  'flex w-full items-start gap-1.5 rounded-sm px-2 py-1.5 text-left text-xs',
                  index === activeIndex ? 'bg-muted' : 'hover:bg-muted/60'
                )}
                onMouseDown={(event) => {
                  event.preventDefault()
                  commit(option.value)
                }}
              >
                <Check
                  className={cn(
                    'mt-0.5 size-3 shrink-0',
                    option.value === selectedValue ? 'opacity-100' : 'opacity-0'
                  )}
                  aria-hidden
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{option.label}</span>
                  {option.hint && option.hint !== option.label ? (
                    <span className="block truncate text-[10px] text-muted-foreground">
                      {option.hint}
                    </span>
                  ) : null}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  )
}
