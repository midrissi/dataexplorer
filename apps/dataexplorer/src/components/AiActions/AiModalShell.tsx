import { cn } from '@4d/ui'
import type { LucideIcon } from 'lucide-react'
import { forwardRef, type ReactNode, useEffect, useImperativeHandle, useRef } from 'react'
import { AssistantSparklesIcon } from '~/components/AssistantSparklesIcon'
import { isMobileShell } from '~/lib/platform'
import './ai-actions.css'

type AiModalShellProps = {
  icon: LucideIcon
  title: string
  subtitle: ReactNode
  children: ReactNode
  footer: ReactNode
  className?: string
}

/** Shared flat chrome for AI action dialogs. */
export function AiModalShell({
  icon: Icon,
  title,
  subtitle,
  children,
  footer,
  className,
}: AiModalShellProps) {
  const mobile = isMobileShell()
  return (
    <div className={cn('ai-action-modal', mobile && 'flex h-full flex-col', className)}>
      <div
        className={cn(
          'border-border shrink-0 border-b px-4 pt-3 pr-10 pb-2.5',
          mobile && 'pt-[max(0.75rem,var(--app-safe-top))]'
        )}
      >
        <div className="flex items-start gap-2.5">
          <div className="border-primary/25 bg-primary/10 relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border">
            <Icon className="text-primary h-4 w-4" aria-hidden />
            <AssistantSparklesIcon
              className="text-primary absolute -top-1 -right-1 h-3 w-3"
              twinkle
            />
          </div>
          <div className="min-w-0 flex-1 pt-0.5">
            <h2 className="text-base font-semibold tracking-tight">{title}</h2>
            <div className="text-muted-foreground mt-0.5 text-xs leading-snug">{subtitle}</div>
          </div>
        </div>
      </div>

      <div className={cn('space-y-3 px-4 py-3', mobile && 'min-h-0 flex-1 overflow-y-auto')}>
        {children}
      </div>

      <div
        className={cn(
          'border-border bg-muted/30 flex flex-col-reverse items-stretch gap-1.5 border-t px-4 py-2 sm:flex-row sm:items-center sm:justify-end',
          mobile && 'shrink-0 pb-[max(0.5rem,var(--app-safe-bottom))]'
        )}
      >
        {footer}
      </div>
    </div>
  )
}

type AiPromptFieldProps = {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  /** Called when the user presses ⌘/Ctrl+Enter in the textarea. */
  onSubmit?: () => void
  placeholder?: string
  disabled?: boolean
  autoFocus?: boolean
  minHeightClass?: string
}

export type AiPromptFieldHandle = {
  focus: () => void
}

export const AiPromptField = forwardRef<AiPromptFieldHandle, AiPromptFieldProps>(
  function AiPromptField(
    {
      id,
      label,
      value,
      onChange,
      onSubmit,
      placeholder,
      disabled,
      autoFocus,
      minHeightClass = 'min-h-[72px]',
    },
    ref
  ) {
    const hasText = value.trim().length > 0
    const textareaRef = useRef<HTMLTextAreaElement>(null)

    useImperativeHandle(ref, () => ({
      focus() {
        const el = textareaRef.current
        if (!el || el.disabled) return
        el.focus()
        const end = el.value.length
        el.setSelectionRange(end, end)
      },
    }))

    useEffect(() => {
      if (!autoFocus || disabled) return
      // Dialog content often steals focus on open; retry briefly so the prompt wins.
      const timers = [0, 50, 120].map((delay) =>
        window.setTimeout(() => {
          const el = textareaRef.current
          if (el && document.activeElement !== el) el.focus()
        }, delay)
      )
      return () => {
        for (const timer of timers) window.clearTimeout(timer)
      }
    }, [autoFocus, disabled])

    return (
      <div className="space-y-1.5">
        <label htmlFor={id} className="text-foreground text-xs font-medium">
          {label}
        </label>
        <div
          className={cn(
            'ai-action-prompt relative rounded-lg',
            hasText && 'ai-action-prompt--active'
          )}
        >
          <textarea
            ref={textareaRef}
            id={id}
            data-allow-typing=""
            className={cn(
              minHeightClass,
              'nokey border-border bg-background w-full resize-y rounded-lg border px-3 py-2 text-sm leading-snug',
              'placeholder:text-muted-foreground/70',
              'focus-visible:border-primary focus-visible:ring-primary/25 focus-visible:ring-2 focus-visible:outline-none',
              'disabled:cursor-not-allowed disabled:opacity-60'
            )}
            placeholder={placeholder}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={(event) => {
              if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
                event.preventDefault()
                event.stopPropagation()
                if (!disabled && onSubmit) onSubmit()
                return
              }
              // Let Escape bubble so the parent Dialog can close.
              if (event.key === 'Escape') return
              event.stopPropagation()
            }}
            disabled={disabled}
          />
        </div>
      </div>
    )
  }
)

type AiExampleChipProps = {
  label: string
  icon?: LucideIcon
  selected?: boolean
  disabled?: boolean
  onClick: () => void
}

export function AiExampleChip({
  label,
  icon: Icon,
  selected,
  disabled,
  onClick,
}: AiExampleChipProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'group inline-flex max-w-full items-start gap-1.5 rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors',
        'hover:border-primary/40 hover:bg-primary/10 hover:text-foreground',
        'disabled:pointer-events-none disabled:opacity-50',
        selected
          ? 'border-primary/40 bg-primary/10 text-foreground'
          : 'border-border bg-background text-muted-foreground'
      )}
    >
      {Icon ? <Icon className="text-primary mt-0.5 h-3 w-3 shrink-0" /> : null}
      <span className="min-w-0 leading-snug">{label}</span>
    </button>
  )
}

export function AiPrimaryButton({
  children,
  disabled,
  loading,
  onClick,
}: {
  children: ReactNode
  disabled?: boolean
  loading?: boolean
  onClick: () => void
}) {
  const mobile = isMobileShell()
  return (
    <button
      type="button"
      disabled={disabled || loading}
      onClick={onClick}
      className={cn(
        'ai-action-cta inline-flex items-center justify-center gap-1.5 rounded-md text-xs font-medium',
        mobile ? 'h-10 px-4' : 'h-6 px-2.5',
        'bg-primary text-primary-foreground',
        'hover:bg-primary/90',
        'disabled:pointer-events-none disabled:opacity-45'
      )}
    >
      {loading ? (
        <span className="border-primary-foreground/30 border-t-primary-foreground h-3 w-3 animate-spin rounded-full border-2" />
      ) : (
        <AssistantSparklesIcon className="h-3 w-3" twinkle />
      )}
      {children}
    </button>
  )
}
