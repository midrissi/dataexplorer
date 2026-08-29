import { Input, cn } from '@4d/ui'
import { useEffect, useRef } from 'react'

/** Name field that sits in the tree row label slot (same height as the text). */
export function ExplorerInlineNameInput({
  initialName,
  ariaLabel,
  selectStem = false,
  /** When true, Enter/blur with the default name still submits (create flows). */
  allowUnchanged = false,
  className,
  onSubmit,
  onCancel,
}: {
  initialName: string
  ariaLabel: string
  /** Select basename without extension (rename files). */
  selectStem?: boolean
  allowUnchanged?: boolean
  className?: string
  onSubmit: (next: string) => void
  onCancel: () => void
}) {
  const ref = useRef<HTMLInputElement>(null)
  const doneRef = useRef(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.focus()
    if (selectStem) {
      const dot = initialName.lastIndexOf('.')
      if (dot > 0) el.setSelectionRange(0, dot)
      else el.select()
    } else {
      el.select()
    }
  }, [initialName, selectStem])

  const finish = (next: string | null) => {
    if (doneRef.current) return
    doneRef.current = true
    const value = next?.trim() ?? ''
    if (!value) {
      onCancel()
      return
    }
    if (!allowUnchanged && value === initialName) {
      onCancel()
      return
    }
    onSubmit(value)
  }

  return (
    <Input
      ref={ref}
      size="inline"
      defaultValue={initialName}
      aria-label={ariaLabel}
      className={cn('min-w-0 flex-1 text-xs leading-4', className)}
      onBlur={() => finish(ref.current?.value ?? null)}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          doneRef.current = true
          onCancel()
          return
        }
        if (event.key === 'Enter') {
          event.preventDefault()
          finish(event.currentTarget.value)
        }
      }}
      onClick={(event) => event.stopPropagation()}
      onMouseDown={(event) => event.stopPropagation()}
    />
  )
}
