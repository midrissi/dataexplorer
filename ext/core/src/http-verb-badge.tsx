import { cn } from '@4d/ui'
import type { HttpVerb } from './http-handlers-document'

export function verbBadgeClass(verb: HttpVerb, active = true): string {
  if (!active) {
    return 'border-border/50 bg-muted/30 text-muted-foreground/70'
  }
  switch (verb) {
    case 'GET':
      return 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-400'
    case 'POST':
      return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
    case 'PUT':
      return 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400'
    case 'DELETE':
      return 'border-destructive/35 bg-destructive/10 text-destructive'
    default:
      return 'border-border/50 bg-muted/40 text-muted-foreground'
  }
}

export function verbAccentClass(verb: HttpVerb | undefined): string {
  switch (verb) {
    case 'GET':
      return 'bg-sky-500'
    case 'POST':
      return 'bg-emerald-500'
    case 'PUT':
      return 'bg-amber-500'
    case 'DELETE':
      return 'bg-destructive'
    default:
      return 'bg-primary'
  }
}

/** Compact verb pill — same density as roles MetaPill / TypeBadge. */
export function HttpVerbBadge({
  verb,
  active = true,
  className,
}: {
  verb: HttpVerb
  active?: boolean
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex h-3.5 shrink-0 items-center rounded border px-1 font-semibold text-[9px] uppercase leading-none tracking-wide',
        verbBadgeClass(verb, active),
        className
      )}
    >
      {verb}
    </span>
  )
}
