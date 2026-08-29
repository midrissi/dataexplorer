import { Input } from '@4d/ui'
import { useEffect, useRef } from 'react'

/** Name field that sits in the tree row label slot (same height as the text). */
export function ExplorerInlineNameInput({
  initialName,
  ariaLabel,
  selectStem = false,
  onSubmit,
  onCancel,
}: {
  initialName: string
  ariaLabel: string
  /** Select basename without extension (rename files). */
  selectStem?: boolean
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
    if (value && value !== initialName) onSubmit(value)
    else onCancel()
  }

  return (
    <Input
      ref={ref}
      size="inline"
      defaultValue={initialName}
      aria-label={ariaLabel}
      className="min-w-0 flex-1 text-xs leading-4"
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
