import { cn } from '@4d/ui'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

/**
 * Shared settings section chrome (favourites / Output channels style):
 * optional page heading, bordered panel with icon header + count, body, optional footer.
 */
export function SettingsChrome({
  heading,
  description,
  icon: Icon,
  panelTitle,
  count,
  headerExtra,
  footer,
  children,
  className,
  bodyClassName,
}: {
  heading?: string
  description?: string
  icon: LucideIcon
  panelTitle: string
  count?: number
  headerExtra?: ReactNode
  footer?: ReactNode
  children: ReactNode
  className?: string
  bodyClassName?: string
}) {
  return (
    <div className={cn('space-y-4', className)}>
      {heading || description ? (
        <div>
          {heading ? <h2 className="font-semibold text-lg tracking-tight">{heading}</h2> : null}
          {description ? (
            <p
              className={cn(
                'max-w-xl text-muted-foreground text-sm leading-relaxed',
                heading && 'mt-1'
              )}
            >
              {description}
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="overflow-hidden rounded-md border border-border/70 bg-muted/10 shadow-xs">
        <div className="flex items-center gap-2 border-border/60 border-b bg-muted/25 px-2 py-1.5">
          <Icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
          <p className="min-w-0 flex-1 font-medium text-xs">{panelTitle}</p>
          {headerExtra}
          {count != null && count > 0 ? (
            <span className="rounded-full border bg-background/80 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground tabular-nums">
              {count}
            </span>
          ) : null}
        </div>

        <div className={cn('bg-background/40', bodyClassName)}>{children}</div>

        {footer ? (
          <div className="border-border/50 border-t bg-muted/15 px-2 py-1.5">{footer}</div>
        ) : null}
      </div>
    </div>
  )
}

/** Dense settings row inside {@link SettingsChrome} body. */
export function SettingsChromeRow({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'border-border/50 border-b px-2 py-2 last:border-b-0 hover:bg-muted/25',
        className
      )}
    >
      {children}
    </div>
  )
}
