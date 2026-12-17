import { cn, Input, Popover, PopoverContent, PopoverTrigger } from '@4d/ui'
import { useAssistant, useAssistantActions } from '@4djs/assistant'
import { Check, ChevronsUpDown, Search } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useTranslation } from '~/i18n'
import { chatModelSuggestions, resolveChatModelEnterSelection } from './chat-model-select'

export function ChatModelSelect() {
  const { t } = useTranslation()
  const models = useAssistant((s) => s.llmModels)
  const selectedModel = useAssistant((s) => s.selectedModel)
  const llmModel = useAssistant((s) => s.llmModel)
  const llmEnabled = useAssistant((s) => s.llmEnabled)
  const { setSelectedModel } = useAssistantActions()
  const value = selectedModel ?? llmModel ?? ''
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const searchRef = useRef<HTMLInputElement>(null)
  const listboxId = useId()

  const suggestions = useMemo(() => chatModelSuggestions(models, query), [models, query])

  useEffect(() => {
    if (!open || suggestions.length === 0) return
    document
      .getElementById(`${listboxId}-option-${activeIndex}`)
      ?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex, listboxId, open, suggestions.length])

  if (!llmEnabled || models.length === 0) return null

  function commit(next: string) {
    const trimmed = next.trim()
    if (!trimmed) return
    setSelectedModel(trimmed)
    setOpen(false)
    setQuery('')
  }

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen)
    if (nextOpen) {
      setQuery('')
      const selectedIndex = models.indexOf(value)
      setActiveIndex(Math.max(selectedIndex, 0))
    }
  }

  const activeOptionId = suggestions.length > 0 ? `${listboxId}-option-${activeIndex}` : undefined

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-label={t('assistant.chat.model')}
          className={cn(
            'inline-flex h-7 max-w-40 min-w-0 items-center gap-1 rounded-sm px-1.5',
            'text-muted-foreground hover:bg-accent hover:text-accent-foreground text-xs',
            'focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none'
          )}
        >
          <span className="min-w-0 truncate">{value || t('assistant.chat.model')}</span>
          <ChevronsUpDown className="h-3 w-3 shrink-0 opacity-60" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-64 p-1.5"
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          searchRef.current?.focus()
        }}
      >
        <div className="relative">
          <Search
            className="text-muted-foreground pointer-events-none absolute top-1/2 left-2 h-3.5 w-3.5 -translate-y-1/2"
            aria-hidden
          />
          <Input
            ref={searchRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setActiveIndex(0)
            }}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown') {
                event.preventDefault()
                setActiveIndex((index) =>
                  suggestions.length === 0 ? 0 : (index + 1) % suggestions.length
                )
                return
              }
              if (event.key === 'ArrowUp') {
                event.preventDefault()
                setActiveIndex((index) =>
                  suggestions.length === 0
                    ? 0
                    : (index - 1 + suggestions.length) % suggestions.length
                )
                return
              }
              if (event.key === 'Enter') {
                event.preventDefault()
                const next = resolveChatModelEnterSelection({
                  query,
                  models,
                  suggestions,
                  open: true,
                  activeIndex,
                })
                if (next) commit(next)
              }
            }}
            placeholder={t('assistant.chat.searchModels')}
            autoComplete="off"
            spellCheck={false}
            role="combobox"
            aria-autocomplete="list"
            aria-controls={listboxId}
            aria-expanded
            aria-activedescendant={activeOptionId}
            aria-label={t('assistant.chat.searchModels')}
            className="h-8 pl-7 font-mono text-xs"
          />
        </div>
        <div
          id={listboxId}
          role="listbox"
          aria-label={t('assistant.chat.modelSuggestions')}
          className="bg-background mt-1.5 max-h-52 overflow-y-auto overscroll-contain rounded-md border"
        >
          {suggestions.length === 0 ? (
            <p className="text-muted-foreground px-2 py-3 text-center text-xs">
              {t('assistant.chat.noModelsMatch')}
            </p>
          ) : (
            suggestions.map((model, index) => {
              const selected = model === value
              const isCustom =
                model === query.trim() &&
                !models.some((entry) => entry.toLowerCase() === model.toLowerCase())
              return (
                <button
                  key={isCustom ? `custom:${model}` : model}
                  id={`${listboxId}-option-${index}`}
                  type="button"
                  role="option"
                  aria-selected={index === activeIndex}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => commit(model)}
                  className={cn(
                    'flex h-7 w-full min-w-0 items-center gap-1.5 px-1.5 text-left text-xs',
                    'hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none',
                    index === activeIndex && 'bg-muted/70'
                  )}
                >
                  <Check
                    className={cn('h-3 w-3 shrink-0', selected ? 'opacity-100' : 'opacity-0')}
                    aria-hidden
                  />
                  <span className="min-w-0 flex-1 truncate font-mono">{model}</span>
                  {isCustom ? (
                    <span className="text-muted-foreground shrink-0 text-[10px]">
                      {t('assistant.chat.customModel')}
                    </span>
                  ) : null}
                </button>
              )
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
