import {
  Button,
  cn,
  Input,
  Popover,
  PopoverAnchor,
  PopoverContent,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@4d/ui'
import { Plus } from 'lucide-react'
import {
  type FocusEvent,
  type KeyboardEvent,
  useCallback,
  useDeferredValue,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { CatalogResourceOption } from './project-catalog'
import {
  createManualResource,
  filterResourceSuggestions,
  inferManualResourceType,
  manualResourceTypes,
  matchExactResource,
  type ResourceSuggestion,
  resourceKey,
} from './resource-filter'
import type { PermissionType } from './roles-document'
import { RolesResourceIcon } from './roles-resource-icon'

const LIST_MAX_HEIGHT = 224

type Props = {
  resources: readonly CatalogResourceOption[]
  /** Already-assigned `${type}:${applyTo}` keys. */
  excludeKeys: ReadonlySet<string>
  placeholder?: string
  typeLabel: (type: PermissionType) => string
  emptyHint?: string
  /** Shown when the typed name is not in the catalog (Enter / Add). */
  manualHint?: string
  addLabel?: string
  allowManual?: boolean
  onAdd: (resource: CatalogResourceOption) => void
}

export function ResourceAutocomplete({
  resources,
  excludeKeys,
  placeholder,
  typeLabel,
  emptyHint,
  manualHint,
  addLabel,
  allowManual = true,
  onAdd,
}: Props) {
  const [query, setQuery] = useState('')
  const [manualType, setManualType] = useState<PermissionType>('dataclass')
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const deferredQuery = useDeferredValue(query)
  const listId = useId()
  const anchorRef = useRef<HTMLDivElement>(null)
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const listRef = useRef<HTMLDivElement>(null)

  const filtered = useMemo(
    () =>
      filterResourceSuggestions(resources, deferredQuery, {
        excludeKeys,
        limit: 80,
      }),
    [resources, deferredQuery, excludeKeys]
  )

  const exact = useMemo(
    () => matchExactResource(resources, query, excludeKeys),
    [resources, query, excludeKeys]
  )

  const canAddManual =
    allowManual && query.trim().length > 0 && !exact
      ? createManualResource(query, manualType)
      : null

  const safeIndex = filtered.length === 0 ? 0 : Math.min(activeIndex, filtered.length - 1)

  useEffect(() => {
    if (!open || filtered.length === 0) return
    const row = listRef.current?.querySelector<HTMLElement>(
      `#${CSS.escape(`${listId}-opt-${safeIndex}`)}`
    )
    row?.scrollIntoView({ block: 'nearest' })
  }, [safeIndex, open, filtered.length, listId])

  useEffect(() => {
    if (!query.trim() || exact) return
    setManualType(inferManualResourceType(query))
  }, [query, exact])

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current != null) {
      clearTimeout(closeTimerRef.current)
    }
    closeTimerRef.current = null
  }, [])

  useEffect(() => () => clearCloseTimer(), [clearCloseTimer])

  const isInside = (node: Node | null) => {
    if (!node) return false
    if (anchorRef.current?.contains(node)) return true
    return Boolean(document.getElementById(listId)?.contains(node))
  }

  const commit = (suggestion: CatalogResourceOption) => {
    clearCloseTimer()
    onAdd(suggestion)
    setQuery('')
    setOpen(false)
    setActiveIndex(0)
  }

  /** Highlight + fill the input; does not insert into the privilege. */
  const selectSuggestion = (suggestion: CatalogResourceOption, index: number) => {
    clearCloseTimer()
    setQuery(suggestion.applyTo)
    setActiveIndex(index)
    setOpen(true)
  }

  const tryAddFromQuery = () => {
    if (exact) {
      commit(exact)
      return
    }
    if (filtered[safeIndex] && open && filtered.length > 0) {
      commit(filtered[safeIndex])
      return
    }
    if (canAddManual) {
      commit(canAddManual)
    }
  }

  const canAdd = Boolean(exact) || Boolean(canAddManual) || (open && filtered.length > 0)

  const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
    const related = event.relatedTarget as Node | null
    if (isInside(related)) return
    clearCloseTimer()
    closeTimerRef.current = setTimeout(() => {
      closeTimerRef.current = null
      if (isInside(document.activeElement)) return
      setOpen(false)
    }, 0)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (!open) {
        setOpen(true)
        setActiveIndex(0)
        return
      }
      if (filtered.length > 0) {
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
    if (event.key === 'Enter') {
      event.preventDefault()
      tryAddFromQuery()
      return
    }
    if (event.key === 'Escape' && open) {
      event.preventDefault()
      setOpen(false)
    }
  }

  const preventOutsideDismissOnAnchor = (event: CustomEvent<{ originalEvent: Event }> | Event) => {
    const target =
      'detail' in event && event.detail?.originalEvent
        ? (event.detail.originalEvent.target as Node | null)
        : ((event as Event).target as Node | null)
    if (target && anchorRef.current?.contains(target)) {
      event.preventDefault()
    }
  }

  const handleOpenChange = (next: boolean) => {
    if (!next && isInside(document.activeElement)) return
    setOpen(next)
  }

  const showManualType = allowManual && query.trim().length > 0 && !exact

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
        <Popover modal={false} open={open} onOpenChange={handleOpenChange}>
          <PopoverAnchor asChild>
            <div ref={anchorRef} className="min-w-[12rem] flex-1">
              <Input
                value={query}
                placeholder={placeholder}
                spellCheck={false}
                role="combobox"
                aria-expanded={open}
                aria-controls={listId}
                aria-autocomplete="list"
                aria-activedescendant={
                  open && filtered[safeIndex] ? `${listId}-opt-${safeIndex}` : undefined
                }
                onChange={(event) => {
                  setQuery(event.target.value)
                  setActiveIndex(0)
                  setOpen(true)
                }}
                onFocus={() => {
                  clearCloseTimer()
                  setOpen(true)
                }}
                onPointerDown={() => {
                  // Input often keeps focus after Escape / pick; a second click
                  // does not fire focus, so reopen explicitly.
                  clearCloseTimer()
                  setOpen(true)
                }}
                onBlur={handleBlur}
                onKeyDown={handleKeyDown}
              />
            </div>
          </PopoverAnchor>
          <PopoverContent
            id={listId}
            role="listbox"
            align="start"
            sideOffset={4}
            className="w-[var(--radix-popover-trigger-width)] min-w-[16rem] overflow-hidden p-0"
            onOpenAutoFocus={(event) => event.preventDefault()}
            onCloseAutoFocus={(event) => event.preventDefault()}
            onPointerDownOutside={preventOutsideDismissOnAnchor}
            onFocusOutside={preventOutsideDismissOnAnchor}
            onInteractOutside={preventOutsideDismissOnAnchor}
          >
            {filtered.length === 0 ? (
              <p className="px-2 py-2 text-muted-foreground text-xs">
                {canAddManual ? (manualHint ?? emptyHint ?? '—') : (emptyHint ?? '—')}
              </p>
            ) : (
              <div
                ref={listRef}
                className="overflow-y-auto overscroll-contain p-1"
                style={{ maxHeight: LIST_MAX_HEIGHT }}
              >
                {filtered.map((option, index) => {
                  const active = index === safeIndex
                  return (
                    <button
                      key={option.key}
                      type="button"
                      id={`${listId}-opt-${index}`}
                      role="option"
                      aria-selected={active}
                      className={cn(
                        'flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-xs outline-none',
                        active ? 'bg-accent text-accent-foreground' : 'hover:bg-muted/60'
                      )}
                      onMouseDown={(event) => event.preventDefault()}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => selectSuggestion(option, index)}
                    >
                      <RolesResourceIcon type={option.type} />
                      <span className="min-w-0 truncate font-medium font-mono">{option.label}</span>
                      <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">
                        {typeLabel(option.type)}
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </PopoverContent>
        </Popover>

        {showManualType ? (
          <Select
            value={manualType}
            onValueChange={(value) => setManualType(value as PermissionType)}
          >
            <SelectTrigger className="h-8 w-[9.5rem] shrink-0 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {manualResourceTypes().map((type) => (
                <SelectItem key={type} value={type} className="text-xs">
                  {typeLabel(type)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}

        <Button
          type="button"
          size="sm"
          className="h-8 shrink-0 gap-1"
          disabled={!canAdd}
          onClick={tryAddFromQuery}
        >
          <Plus className="size-3.5" aria-hidden />
          {addLabel ?? 'Add'}
        </Button>
      </div>
    </div>
  )
}

export type { ResourceSuggestion }
export { resourceKey }
