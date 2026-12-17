import { Plus, X } from 'lucide-react'
import * as React from 'react'
import { cn } from '../lib/utils'
import { Button } from './button'
import { Input } from './input'
import {
  applyPasteAtIndex,
  commitStringListDraft,
  compactStringList,
  removeStringListItem,
  splitStringListLines,
  updateStringListItem,
} from './string-list-editor-utils'
import { useStableListKeys } from './use-stable-list-keys'

export interface StringListEditorProps {
  value: readonly string[]
  onChange: (next: string[]) => void
  id?: string
  className?: string
  disabled?: boolean
  placeholder?: string
  emptyLabel?: string
  /** Defaults to "Add item". */
  addLabel?: string
  /** Defaults to "Remove item". */
  removeLabel?: string
  /** Monospace inputs. Defaults to true. */
  mono?: boolean
  /** Max rows visible before scrolling. Defaults to 8. */
  maxVisibleRows?: number
  'aria-label'?: string
  'aria-describedby'?: string
}

const ROW_HEIGHT_REM = 2

export function StringListEditor({
  value,
  onChange,
  id,
  className,
  disabled = false,
  placeholder,
  emptyLabel,
  addLabel = 'Add item',
  removeLabel = 'Remove item',
  mono = true,
  maxVisibleRows = 8,
  'aria-label': ariaLabel,
  'aria-describedby': ariaDescribedBy,
}: StringListEditorProps) {
  const [draft, setDraft] = React.useState('')
  const itemRefs = React.useRef<(HTMLInputElement | null)[]>([])
  const draftRef = React.useRef<HTMLInputElement>(null)
  const rowKeys = useStableListKeys(value.length)

  const inputClassName = cn(
    'focus-visible:ring-ring/50 h-7 border-0 bg-transparent shadow-none focus-visible:ring-1 focus-visible:ring-inset',
    mono && 'font-mono text-xs'
  )

  const focusItem = (index: number) => {
    requestAnimationFrame(() => {
      itemRefs.current[index]?.focus()
    })
  }

  const focusDraft = () => {
    requestAnimationFrame(() => {
      draftRef.current?.focus()
    })
  }

  const commitDraft = () => {
    const next = commitStringListDraft(value, draft)
    if (!next) return false
    onChange(next)
    setDraft('')
    return true
  }

  const handleItemPaste = (index: number, event: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData('text')
    if (!pasted.includes('\n') && !pasted.includes('\r')) return
    event.preventDefault()
    onChange(applyPasteAtIndex(value, index, pasted))
  }

  const handleDraftPaste = (event: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData('text')
    if (!pasted.includes('\n') && !pasted.includes('\r')) return
    event.preventDefault()
    const lines = splitStringListLines(pasted)
    if (lines.length === 0) return
    const prefix = draft.trim()
    onChange(prefix ? [...value, prefix, ...lines] : [...value, ...lines])
    setDraft('')
  }

  const handleItemKeyDown = (index: number, event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      if (index < value.length - 1) {
        focusItem(index + 1)
      } else {
        focusDraft()
      }
      return
    }
    if (event.key === 'Backspace' && value[index] === '' && !event.nativeEvent.isComposing) {
      event.preventDefault()
      onChange(removeStringListItem(value, index))
      if (index > 0) {
        focusItem(index - 1)
      } else {
        focusDraft()
      }
    }
  }

  const handleDraftKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      if (commitDraft()) focusDraft()
      return
    }
    if (
      event.key === 'Backspace' &&
      draft === '' &&
      value.length > 0 &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault()
      focusItem(value.length - 1)
    }
  }

  const handleItemBlur = (index: number, event: React.FocusEvent<HTMLInputElement>) => {
    const nextTarget = event.relatedTarget as Node | null
    const stayingInList = event.currentTarget
      .closest('[data-string-list-editor]')
      ?.contains(nextTarget)
    if (stayingInList) return
    if (value[index]?.trim() === '') {
      onChange(compactStringList(value))
    }
  }

  return (
    <fieldset
      data-string-list-editor
      aria-label={ariaLabel}
      aria-describedby={ariaDescribedBy}
      className={cn(
        'border-input bg-background m-0 max-w-2xl min-w-0 overflow-hidden rounded-sm border p-0',
        disabled && 'pointer-events-none opacity-50',
        className
      )}
    >
      <div
        className="overflow-y-auto"
        style={{ maxHeight: `${maxVisibleRows * ROW_HEIGHT_REM}rem` }}
      >
        {value.length === 0 && emptyLabel ? (
          <p className="text-muted-foreground px-2.5 py-1.5 text-xs">{emptyLabel}</p>
        ) : null}
        {value.map((item, index) => (
          <div
            key={rowKeys[index]}
            className="group border-border/60 relative flex items-center border-b last:border-b-0"
          >
            <Input
              ref={(el) => {
                itemRefs.current[index] = el
              }}
              id={index === 0 ? id : undefined}
              value={item}
              disabled={disabled}
              placeholder={placeholder}
              spellCheck={false}
              className={cn(inputClassName, 'pr-8')}
              aria-label={`${ariaLabel ?? 'Item'} ${index + 1}`}
              onChange={(event) => onChange(updateStringListItem(value, index, event.target.value))}
              onPaste={(event) => handleItemPaste(index, event)}
              onKeyDown={(event) => handleItemKeyDown(index, event)}
              onBlur={(event) => handleItemBlur(index, event)}
            />
            <Button
              type="button"
              variant="ghost"
              size="iconXs"
              disabled={disabled}
              aria-label={removeLabel}
              className="absolute top-1/2 right-1 -translate-y-1/2 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 focus-visible:opacity-100"
              onClick={() => {
                onChange(removeStringListItem(value, index))
                focusDraft()
              }}
            >
              <X />
            </Button>
          </div>
        ))}
      </div>
      <div className="border-border/60 bg-muted/20 flex items-center border-t">
        <Input
          ref={draftRef}
          id={value.length === 0 ? id : undefined}
          value={draft}
          disabled={disabled}
          placeholder={placeholder ?? addLabel}
          spellCheck={false}
          className={cn(inputClassName, 'min-w-0 flex-1')}
          aria-label={addLabel}
          onChange={(event) => setDraft(event.target.value)}
          onPaste={handleDraftPaste}
          onKeyDown={handleDraftKeyDown}
          onBlur={() => {
            commitDraft()
          }}
        />
        <Button
          type="button"
          variant="ghost"
          size="iconXs"
          disabled={disabled || !draft.trim()}
          aria-label={addLabel}
          className="mr-1 shrink-0"
          onClick={() => {
            if (commitDraft()) focusDraft()
          }}
        >
          <Plus />
        </Button>
      </div>
    </fieldset>
  )
}
