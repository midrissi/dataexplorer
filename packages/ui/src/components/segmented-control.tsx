import type { LucideIcon } from 'lucide-react'
import type { MouseEvent, ReactNode } from 'react'
import { cn } from '../lib/utils'

export type SegmentedControlOption<T extends string> = {
  value: T
  label: ReactNode
  icon?: LucideIcon
  ariaLabel?: string
}

export type SegmentedControlProps<T extends string> = {
  value: T
  options: SegmentedControlOption<T>[]
  onValueChange: (value: T, event: MouseEvent<HTMLButtonElement>) => void
  className?: string
  /** Stretch segments evenly across the available width. */
  fullWidth?: boolean
  /**
   * `sm` — compact toolbar (default).
   * `md` — touch-friendly targets (~32px).
   */
  size?: 'sm' | 'md'
  /** Associates with a `<label htmlFor>` when provided. */
  id?: string
  /** Accessible name for the group. */
  'aria-label'?: string
  title?: string
}

/**
 * Compact segmented control (Binary/EntityList style):
 * bordered muted track; active segment uses elevated background (not primary fill).
 */
export function SegmentedControl<T extends string>({
  value,
  options,
  onValueChange,
  className,
  fullWidth = false,
  size = 'sm',
  id,
  'aria-label': ariaLabel,
  title,
}: SegmentedControlProps<T>) {
  const md = size === 'md'
  return (
    <fieldset
      id={id}
      title={title}
      className={cn(
        'bg-muted/40 m-0 inline-flex w-fit max-w-full min-w-0 flex-wrap items-center gap-0.5 rounded-md border p-0.5',
        md ? 'min-h-9' : 'min-h-6 rounded-sm p-px',
        fullWidth && 'flex w-full flex-nowrap',
        className
      )}
    >
      {ariaLabel ? <legend className="sr-only">{ariaLabel}</legend> : null}
      {options.map((option) => {
        const active = option.value === value
        const Icon = option.icon
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            aria-label={option.ariaLabel}
            onClick={(event) => onValueChange(option.value, event)}
            className={cn(
              'inline-flex touch-manipulation items-center justify-center gap-1 rounded-sm font-medium transition-colors',
              md ? 'h-8 gap-1.5 px-2.5 text-xs' : 'h-5 px-1.5 text-[11px]',
              fullWidth && 'min-w-0 flex-1',
              active
                ? 'bg-background text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {Icon ? (
              <Icon
                className={cn('shrink-0 opacity-70', md ? 'size-3.5' : 'size-2.5')}
                aria-hidden
              />
            ) : null}
            <span className={cn(fullWidth && 'truncate')}>{option.label}</span>
          </button>
        )
      })}
    </fieldset>
  )
}
