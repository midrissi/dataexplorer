import { Plus, X } from 'lucide-react'
import * as React from 'react'
import { cn } from '../lib/utils'
import { Button } from './button'
import { Input } from './input'
import {
  commitStringPairDraft,
  compactStringPairs,
  removeStringPair,
  type StringPair,
  updateStringPair,
} from './string-pair-list-editor-utils'
import { SuggestionCombobox, type SuggestionOption } from './string-pair-value-combobox'
import { useStableListKeys } from './use-stable-list-keys'

export interface StringPairListEditorProps {
  value: readonly StringPair[]
  onChange: (next: StringPair[]) => void
  valueSuggestions: readonly SuggestionOption[]
  id?: string
  className?: string
  disabled?: boolean
  keyPlaceholder?: string
  valuePlaceholder?: string
  /** Defaults to "Add item". */
  addLabel?: string
  /** Defaults to "Remove item". */
  removeLabel?: string
  keyColumnLabel?: string
  valueColumnLabel?: string
  /** Max rows visible before scrolling. Defaults to 8. */
  maxVisibleRows?: number
  'aria-label'?: string
  'aria-describedby'?: string
}

const ROW_HEIGHT_REM = 2

/** Shared row template: key | divider | value | actions */
const ROW_GRID_CLASS = 'grid grid-cols-[minmax(0,1.2fr)_1px_minmax(0,1fr)_1.75rem] items-center'

export function StringPairListEditor({
  value,
  onChange,
  valueSuggestions,
  id,
  className,
  disabled = false,
  keyPlaceholder,
  valuePlaceholder,
  addLabel = 'Add item',
  removeLabel = 'Remove item',
  keyColumnLabel,
  valueColumnLabel,
  maxVisibleRows = 8,
  'aria-label': ariaLabel,
  'aria-describedby': ariaDescribedBy,
}: StringPairListEditorProps) {
  const [draft, setDraft] = React.useState<StringPair>({ key: '', value: '' })
  const keyRefs = React.useRef<(HTMLInputElement | null)[]>([])
  const valueRefs = React.useRef<(HTMLInputElement | null)[]>([])
  const draftKeyRef = React.useRef<HTMLInputElement>(null)
  const draftValueRef = React.useRef<HTMLInputElement>(null)
  const rowKeys = useStableListKeys(value.length)

  const inputClassName =
    'h-7 border-0 bg-transparent shadow-none focus-visible:ring-1 focus-visible:ring-ring/50 focus-visible:ring-inset'

  const focusKey = (index: number) => {
    requestAnimationFrame(() => {
      keyRefs.current[index]?.focus()
    })
  }

  const focusDraftKey = () => {
    requestAnimationFrame(() => {
      draftKeyRef.current?.focus()
    })
  }

  const commitDraft = () => {
    const next = commitStringPairDraft(value, draft)
    if (!next) return false
    onChange(next)
    setDraft({ key: '', value: '' })
    return true
  }

  const handleRowBlur = (index: number, event: React.FocusEvent<HTMLElement>) => {
    const nextTarget = event.relatedTarget as Node | null
    const stayingInList = event.currentTarget
      .closest('[data-string-pair-list-editor]')
      ?.contains(nextTarget)
    if (stayingInList) return
    const pair = value[index]
    if (pair && !pair.key.trim() && !pair.value.trim()) {
      onChange(compactStringPairs(value))
    }
  }

  const handleDraftKeyDown = (
    field: 'key' | 'value',
    event: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      if (commitDraft()) {
        focusDraftKey()
      } else if (field === 'key') {
        draftValueRef.current?.focus()
      }
      return
    }
    if (
      event.key === 'Backspace' &&
      field === 'key' &&
      draft.key === '' &&
      value.length > 0 &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault()
      focusKey(value.length - 1)
    }
  }

  const handleItemKeyDown = (
    index: number,
    field: 'key' | 'value',
    event: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      if (field === 'key') {
        valueRefs.current[index]?.focus()
        return
      }
      if (index < value.length - 1) {
        focusKey(index + 1)
      } else {
        focusDraftKey()
      }
    }
  }

  return (
    <fieldset
      data-string-pair-list-editor
      aria-label={ariaLabel}
      aria-describedby={ariaDescribedBy}
      className={cn(
        'border-input bg-background m-0 max-w-2xl min-w-0 overflow-hidden rounded-sm border p-0',
        disabled && 'pointer-events-none opacity-50',
        className
      )}
    >
      {keyColumnLabel || valueColumnLabel ? (
        <div
          className={cn(
            ROW_GRID_CLASS,
            'border-border/60 bg-muted/30 text-muted-foreground border-b px-0 py-1 text-[10px] font-medium tracking-wide uppercase'
          )}
        >
          <span className="min-w-0 px-2.5">{keyColumnLabel}</span>
          <div className="bg-border/60 self-stretch" aria-hidden />
          <span className="min-w-0 px-2.5">{valueColumnLabel}</span>
          <span aria-hidden />
        </div>
      ) : null}
      <div
        className="overflow-y-auto"
        style={{ maxHeight: `${maxVisibleRows * ROW_HEIGHT_REM}rem` }}
      >
        {value.map((pair, index) => (
          <div
            key={rowKeys[index]}
            className={cn(ROW_GRID_CLASS, 'group border-border/60 border-b last:border-b-0')}
          >
            <Input
              ref={(el) => {
                keyRefs.current[index] = el
              }}
              id={index === 0 ? id : undefined}
              value={pair.key}
              disabled={disabled}
              placeholder={keyPlaceholder}
              spellCheck={false}
              className={cn(inputClassName, 'w-full min-w-0 font-mono text-xs')}
              aria-label={`${keyColumnLabel ?? 'Path'} ${index + 1}`}
              onChange={(event) =>
                onChange(updateStringPair(value, index, { key: event.target.value }))
              }
              onKeyDown={(event) => handleItemKeyDown(index, 'key', event)}
              onBlur={(event) => handleRowBlur(index, event)}
            />
            <div className="bg-border/60 self-stretch" aria-hidden />
            <SuggestionCombobox
              ref={(el) => {
                valueRefs.current[index] = el
              }}
              value={pair.value}
              disabled={disabled}
              placeholder={valuePlaceholder}
              suggestions={valueSuggestions}
              aria-label={`${valueColumnLabel ?? 'Language'} ${index + 1}`}
              className="w-full min-w-0"
              inputClassName={cn(inputClassName, 'w-full min-w-0 text-xs')}
              onChange={(nextValue) =>
                onChange(updateStringPair(value, index, { value: nextValue }))
              }
              onKeyDown={(event) => handleItemKeyDown(index, 'value', event)}
              onBlur={(event) => handleRowBlur(index, event)}
            />
            <Button
              type="button"
              variant="ghost"
              size="iconXs"
              disabled={disabled}
              aria-label={removeLabel}
              className="justify-self-center opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 focus-visible:opacity-100"
              onClick={() => {
                onChange(removeStringPair(value, index))
                focusDraftKey()
              }}
            >
              <X />
            </Button>
          </div>
        ))}
      </div>
      <div className={cn(ROW_GRID_CLASS, 'border-border/60 bg-muted/20 border-t')}>
        <Input
          ref={draftKeyRef}
          id={value.length === 0 ? id : undefined}
          value={draft.key}
          disabled={disabled}
          placeholder={keyPlaceholder ?? addLabel}
          spellCheck={false}
          className={cn(inputClassName, 'w-full min-w-0 font-mono text-xs')}
          aria-label={keyColumnLabel ?? addLabel}
          onChange={(event) => setDraft((prev) => ({ ...prev, key: event.target.value }))}
          onKeyDown={(event) => handleDraftKeyDown('key', event)}
          onBlur={(event) => {
            const nextTarget = event.relatedTarget as Node | null
            if (
              nextTarget &&
              (draftValueRef.current?.contains(nextTarget) ||
                (nextTarget instanceof Element && nextTarget.closest('[role="listbox"]')))
            ) {
              return
            }
            commitDraft()
          }}
        />
        <div className="bg-border/60 self-stretch" aria-hidden />
        <SuggestionCombobox
          ref={draftValueRef}
          value={draft.value}
          disabled={disabled}
          placeholder={valuePlaceholder}
          suggestions={valueSuggestions}
          aria-label={valueColumnLabel ?? addLabel}
          className="w-full min-w-0"
          inputClassName={cn(inputClassName, 'w-full min-w-0 text-xs')}
          onChange={(nextValue) => setDraft((prev) => ({ ...prev, value: nextValue }))}
          onKeyDown={(event) => handleDraftKeyDown('value', event)}
          onBlur={(event) => {
            const nextTarget = event.relatedTarget as Node | null
            if (nextTarget instanceof Element && nextTarget.closest('[role="listbox"]')) {
              return
            }
            commitDraft()
          }}
        />
        <Button
          type="button"
          variant="ghost"
          size="iconXs"
          disabled={disabled || !draft.key.trim() || !draft.value.trim()}
          aria-label={addLabel}
          className="justify-self-center"
          onClick={() => {
            if (commitDraft()) focusDraftKey()
          }}
        >
          <Plus />
        </Button>
      </div>
    </fieldset>
  )
}
