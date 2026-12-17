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
        'border-border/60 bg-muted/10 flex flex-col overflow-hidden rounded-md border',
        fill && 'h-full min-h-0',
        className
      )}
    >
      <div className="border-border/50 bg-muted/20 flex h-7 shrink-0 items-center gap-1.5 border-b px-2">
        <Icon className="text-muted-foreground h-3 w-3 shrink-0" aria-hidden />
        <span className="min-w-0 flex-1 truncate text-[11px] font-medium">{title}</span>
        {badge != null ? (
          <span className="bg-muted/80 text-muted-foreground inline-flex max-w-[45%] items-center gap-1 truncate rounded px-1 py-px font-mono text-[10px] tabular-nums">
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
      <span className="text-muted-foreground text-[10px] font-medium tracking-wide uppercase">
        {label}
      </span>
      {children}
      {error ? (
        <p className="text-destructive text-[10px] leading-snug">{error}</p>
      ) : hint ? (
        <p className="text-muted-foreground/80 text-[10px] leading-snug">{hint}</p>
      ) : null}
    </div>
  )
}
