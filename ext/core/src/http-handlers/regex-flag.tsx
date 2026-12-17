import { cn } from '@4d/ui'

type Props = {
  active: boolean
  /** Keep width when inactive in view mode (invisible). */
  reserved?: boolean
  label: string
  title?: string
  onClick?: () => void
  className?: string
}

/**
 * Regex mode flag — dashed mono chip so it never reads as an HTTP verb pill.
 */
export function HttpRegexFlag({
  active,
  reserved = false,
  label,
  title,
  onClick,
  className,
}: Props) {
  const chipClass = cn(
    'inline-flex h-3.5 items-center justify-center rounded-sm border border-dashed px-1 font-mono text-[9px] leading-none tracking-tight',
    active
      ? 'bg-background border-violet-500/45 text-violet-700 dark:text-violet-400'
      : 'border-border/55 text-muted-foreground/50 bg-transparent',
    onClick && !active && 'hover:border-border hover:text-muted-foreground',
    reserved && 'invisible',
    className
  )

  if (!onClick) {
    return (
      <span
        title={title ?? label}
        aria-hidden={reserved || undefined}
        className="inline-flex h-full items-center justify-center"
      >
        <span className={chipClass}>/.*/</span>
      </span>
    )
  }

  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={label}
      title={title ?? label}
      onClick={onClick}
      className={cn(
        'focus-visible:ring-ring inline-flex h-full items-center justify-center rounded-sm focus-visible:ring-2 focus-visible:outline-none',
        reserved && 'pointer-events-none invisible'
      )}
    >
      <span className={chipClass}>/.*/</span>
    </button>
  )
}
