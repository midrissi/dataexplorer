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
          {heading ? <h2 className="text-lg font-semibold tracking-tight">{heading}</h2> : null}
          {description ? (
            <p
              className={cn(
                'text-muted-foreground max-w-xl text-sm leading-relaxed',
                heading && 'mt-1'
              )}
            >
              {description}
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="border-border/70 bg-muted/10 overflow-hidden rounded-md border shadow-xs">
        <div className="border-border/60 bg-muted/25 flex items-center gap-2 border-b px-2 py-1.5">
          <Icon className="text-muted-foreground h-3.5 w-3.5 shrink-0" aria-hidden />
          <p className="min-w-0 flex-1 text-xs font-medium">{panelTitle}</p>
          {headerExtra}
          {count != null && count > 0 ? (
            <span className="bg-background/80 text-muted-foreground rounded-full border px-1.5 py-0.5 font-mono text-[10px] tabular-nums">
              {count}
            </span>
          ) : null}
        </div>

        <div className={cn('bg-background/40', bodyClassName)}>{children}</div>

        {footer ? (
          <div className="border-border/50 bg-muted/15 border-t px-2 py-1.5">{footer}</div>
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
        'border-border/50 hover:bg-muted/25 border-b px-2 py-2 last:border-b-0',
        className
      )}
    >
      {children}
    </div>
  )
}
