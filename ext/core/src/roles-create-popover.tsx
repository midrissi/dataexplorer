import {
  Button,
  Input,
  Label,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@4d/ui'
import { Plus } from 'lucide-react'
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { validateName } from './roles-document'

type Props = {
  addLabel: string
  title: string
  nameLabel: string
  createLabel: string
  cancelLabel: string
  invalidNameLabel: string
  takenNameLabel: string
  isNameTaken: (name: string) => boolean
  /** Create without selecting; return true when accepted. */
  onCreate: (name: string) => boolean
}

/**
 * + button popover for batch-creating roles/privileges.
 * Enter creates, clears the field, and keeps the popover open.
 */
export function RolesCreatePopover({
  addLabel,
  title,
  nameLabel,
  createLabel,
  cancelLabel,
  invalidNameLabel,
  takenNameLabel,
  isNameTaken,
  onCreate,
}: Props) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const titleId = useId()
  const errorId = useId()

  useEffect(() => {
    if (!open) return
    setName('')
    setError(null)
    const frame = requestAnimationFrame(() => inputRef.current?.focus())
    return () => cancelAnimationFrame(frame)
  }, [open])

  const tryCreate = (): boolean => {
    const trimmed = name.trim()
    if (!trimmed) {
      setError(invalidNameLabel)
      return false
    }
    if (!validateName(trimmed)) {
      setError(invalidNameLabel)
      return false
    }
    if (isNameTaken(trimmed)) {
      setError(takenNameLabel)
      return false
    }
    const ok = onCreate(trimmed)
    if (!ok) {
      setError(takenNameLabel)
      return false
    }
    setName('')
    setError(null)
    requestAnimationFrame(() => inputRef.current?.focus())
    return true
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    tryCreate()
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      event.stopPropagation()
      tryCreate()
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-6 shrink-0 text-muted-foreground hover:text-foreground"
          aria-label={addLabel}
          title={addLabel}
        >
          <Plus className="size-3.5" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        side="right"
        sideOffset={6}
        className="w-64 space-y-2.5 p-3"
        aria-labelledby={titleId}
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          inputRef.current?.focus()
        }}
      >
        <p id={titleId} className="font-medium text-sm">
          {title}
        </p>
        <form className="space-y-2" onSubmit={handleSubmit}>
          <div className="space-y-1">
            <Label htmlFor={`${titleId}-name`} className="text-xs">
              {nameLabel}
            </Label>
            <Input
              ref={inputRef}
              id={`${titleId}-name`}
              value={name}
              spellCheck={false}
              autoComplete="off"
              className="h-8 font-mono text-xs"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errorId : undefined}
              onChange={(event) => {
                setName(event.target.value)
                if (error) setError(null)
              }}
              onKeyDown={handleKeyDown}
            />
            {error ? (
              <p id={errorId} role="alert" className="text-[11px] text-destructive">
                {error}
              </p>
            ) : null}
          </div>
          <div className="flex justify-end gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              onClick={() => setOpen(false)}
            >
              {cancelLabel}
            </Button>
            <Button type="submit" size="sm" className="h-7 text-xs">
              {createLabel}
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  )
}
