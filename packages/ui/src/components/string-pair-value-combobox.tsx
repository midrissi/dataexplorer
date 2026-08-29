import * as React from 'react'
import { cn } from '../lib/utils'
import { Input } from './input'
import { Popover, PopoverAnchor, PopoverContent } from './popover'

export interface SuggestionOption {
  id: string
  label: string
}

export interface SuggestionComboboxProps {
  value: string
  onChange: (next: string) => void
  suggestions: readonly SuggestionOption[]
  id?: string
  disabled?: boolean
  placeholder?: string
  className?: string
  inputClassName?: string
  'aria-label'?: string
  onKeyDown?: (event: React.KeyboardEvent<HTMLInputElement>) => void
  onBlur?: (event: React.FocusEvent<HTMLInputElement>) => void
  onFocus?: (event: React.FocusEvent<HTMLInputElement>) => void
}

function filterSuggestions(
  suggestions: readonly SuggestionOption[],
  query: string
): SuggestionOption[] {
  const q = query.trim().toLowerCase()
  if (!q) return [...suggestions]
  return suggestions.filter(
    (item) => item.id.toLowerCase().includes(q) || item.label.toLowerCase().includes(q)
  )
}

export const SuggestionCombobox = React.forwardRef<HTMLInputElement, SuggestionComboboxProps>(
  function SuggestionCombobox(
    {
      value,
      onChange,
      suggestions,
      id,
      disabled = false,
      placeholder,
      className,
      inputClassName,
      'aria-label': ariaLabel,
      onKeyDown,
      onBlur,
      onFocus,
    },
    ref
  ) {
    const [open, setOpen] = React.useState(false)
    const [activeIndex, setActiveIndex] = React.useState(0)
    const listId = React.useId()

    const filtered = React.useMemo(
      () => filterSuggestions(suggestions, value),
      [suggestions, value]
    )

    const pick = (option: SuggestionOption) => {
      onChange(option.id)
      setOpen(false)
    }

    const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'ArrowDown') {
        if (!open) {
          setOpen(true)
          setActiveIndex(0)
          event.preventDefault()
          return
        }
        if (filtered.length > 0) {
          event.preventDefault()
          setActiveIndex((i) => (i + 1) % filtered.length)
        }
        return
      }
      if (event.key === 'ArrowUp') {
        if (open && filtered.length > 0) {
          event.preventDefault()
          setActiveIndex((i) => (i - 1 + filtered.length) % filtered.length)
        }
        return
      }
      if (event.key === 'Enter' && open && filtered[activeIndex]) {
        event.preventDefault()
        pick(filtered[activeIndex])
        return
      }
      if (event.key === 'Escape' && open) {
        event.preventDefault()
        setOpen(false)
        return
      }
      onKeyDown?.(event)
    }

    return (
      <Popover open={open && !disabled} onOpenChange={setOpen}>
        <PopoverAnchor asChild>
          <div className={cn('w-full min-w-0', className)}>
            <Input
              ref={ref}
              id={id}
              value={value}
              disabled={disabled}
              placeholder={placeholder}
              spellCheck={false}
              role="combobox"
              aria-expanded={open}
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={
                open && filtered[activeIndex] ? `${listId}-opt-${activeIndex}` : undefined
              }
              aria-label={ariaLabel}
              className={inputClassName}
              onChange={(event) => {
                onChange(event.target.value)
                setActiveIndex(0)
                setOpen(true)
              }}
              onFocus={(event) => {
                setActiveIndex(0)
                setOpen(true)
                onFocus?.(event)
              }}
              onBlur={onBlur}
              onKeyDown={handleKeyDown}
            />
          </div>
        </PopoverAnchor>
        <PopoverContent
          id={listId}
          role="listbox"
          align="start"
          sideOffset={4}
          className="max-h-56 min-w-[10rem] overflow-y-auto p-1"
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
        >
          {filtered.length === 0
            ? null
            : filtered.map((option, index) => {
                const showId = option.label !== option.id
                return (
                  <button
                    key={option.id}
                    type="button"
                    id={`${listId}-opt-${index}`}
                    role="option"
                    aria-selected={index === activeIndex}
                    className={cn(
                      'flex w-full items-baseline gap-2 rounded-sm px-2 py-1.5 text-left text-xs outline-none',
                      index === activeIndex
                        ? 'bg-accent text-accent-foreground'
                        : 'hover:bg-muted/60'
                    )}
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => pick(option)}
                  >
                    <span className="min-w-0 truncate font-medium">{option.label}</span>
                    {showId ? (
                      <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                        {option.id}
                      </span>
                    ) : null}
                  </button>
                )
              })}
        </PopoverContent>
      </Popover>
    )
  }
)
