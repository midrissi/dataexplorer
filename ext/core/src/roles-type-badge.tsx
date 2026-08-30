import { cn } from '@4d/ui'
import type { PermissionType } from './roles-document'

export function typeLabel(
  t: (key: string, params?: Record<string, string>) => string,
  type: PermissionType
): string {
  const key = `roles.type.${type}`
  const translated = t(key)
  return translated === key ? type : translated
}

/** Compact type badge — same density as HTTP client favourites method badges. */
export function TypeBadge({
  type,
  t,
  label,
  className,
}: {
  type: PermissionType
  t?: (key: string, params?: Record<string, string>) => string
  /** Precomputed label — avoids calling `t` per row during scroll. */
  label?: string
  className?: string
}) {
  const text = label ?? (t ? typeLabel(t, type) : type)
  return (
    <span
      className={cn(
        'inline-flex h-4 shrink-0 items-center justify-center rounded border px-1 font-semibold text-[9px] uppercase leading-none tracking-wide',
        typeBadgeClass(type),
        className
      )}
    >
      {text}
    </span>
  )
}

export function typeBadgeClass(type: PermissionType): string {
  switch (type) {
    case 'datastore':
      return 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-400'
    case 'dataclass':
      return 'border-primary/30 bg-primary/10 text-primary'
    case 'attribute':
      return 'border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-400'
    case 'singleton':
    case 'singletonMethod':
      return 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400'
    case 'method':
    case 'dsMethod':
    case 'dataclassMethod':
    case 'entityMethod':
    case 'entityselMethod':
      return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
    default:
      return 'border-border/60 bg-muted/40 text-muted-foreground'
  }
}
