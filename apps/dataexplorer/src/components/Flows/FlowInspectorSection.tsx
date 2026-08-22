import { cn } from '@4d/ui'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { isMobileShell } from '~/lib/platform'

export function inspectorControlClass(extra?: string) {
  return cn(isMobileShell() ? 'min-h-9 text-sm' : 'h-7 text-[11px]', extra)
}

/**
 * Favourites / Method Executor–style panel chrome for the flow inspector.
 * One outer border only — keep inner content borderless and dense.
 */
export function FlowInspectorSection({
  icon: Icon,
  title,
  badge,
  children,
  className,
  bodyClassName,
  /** Stretch to parent height (dock layout); body scrolls or flexes inside. */
  fill = false,
  /** Skip the titled chrome (mobile dock uses a segmented control instead). */
  hideHeader = false,
}: {
  icon: LucideIcon
  title: string
  badge?: ReactNode
  children: ReactNode
  className?: string
  bodyClassName?: string
  fill?: boolean
  hideHeader?: boolean
}) {
  if (hideHeader) {
    return (
      <div
        className={cn('min-h-0', fill && 'flex h-full min-h-0 flex-col', className, bodyClassName)}
      >
        {children}
      </div>
    )
  }

  return (
    <div
      className={cn(
        'flex flex-col overflow-hidden rounded-md border border-border/60 bg-muted/10',
        fill && 'h-full min-h-0',
        className
      )}
    >
      <div className="flex h-7 shrink-0 items-center gap-1.5 border-border/50 border-b bg-muted/20 px-2">
        <Icon className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden />
        <span className="min-w-0 flex-1 truncate font-medium text-[11px]">{title}</span>
        {badge != null ? (
          <span className="inline-flex max-w-[45%] items-center gap-1 truncate rounded bg-muted/80 px-1 py-px font-mono text-[10px] text-muted-foreground tabular-nums">
            {badge}
          </span>
        ) : null}
      </div>
      <div
        className={cn('min-h-0 p-2', fill ? 'flex flex-1 flex-col' : 'space-y-2', bodyClassName)}
      >
        {children}
      </div>
    </div>
  )
}

export function FlowInspectorField({
  label,
  hint,
  error,
  children,
  className,
}: {
  label: string
  hint?: string
  error?: string | null
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn('block space-y-0.5', className)}>
      <span className="font-medium text-[10px] text-muted-foreground uppercase tracking-wide">
        {label}
      </span>
      {children}
      {error ? (
        <p className="text-[10px] text-destructive leading-snug">{error}</p>
      ) : hint ? (
        <p className="text-[10px] text-muted-foreground/80 leading-snug">{hint}</p>
      ) : null}
    </div>
  )
}
