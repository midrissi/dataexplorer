import { cn, TooltipProvider } from '@4d/ui'
import { Loader2, MessageSquare } from 'lucide-react'
import type { ReactNode } from 'react'

export function ChatPanelHeader({
  title,
  subtitle,
  compactingLabel,
  compacting,
  className,
  actions,
}: {
  title: string
  subtitle?: string
  compactingLabel: string
  compacting: boolean
  className?: string
  actions: ReactNode
}) {
  return (
    <TooltipProvider delayDuration={250}>
      <header
        className={cn(
          'flex shrink-0 items-center gap-2 border-border border-b bg-muted/20 px-2.5 py-1.5',
          className
        )}
      >
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border/70 bg-background text-muted-foreground">
          <MessageSquare className="h-3.5 w-3.5" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-medium text-foreground text-sm leading-tight">{title}</h2>
          {compacting ? (
            <p className="flex items-center gap-1 text-muted-foreground text-xs leading-tight">
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
              {compactingLabel}
            </p>
          ) : subtitle ? (
            <p className="truncate text-muted-foreground text-xs leading-tight">{subtitle}</p>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-0.5">{actions}</div>
      </header>
    </TooltipProvider>
  )
}
