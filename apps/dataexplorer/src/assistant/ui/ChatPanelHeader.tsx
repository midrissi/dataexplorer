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
          'border-border bg-muted/20 flex shrink-0 items-center gap-2 border-b px-2.5 py-1.5',
          className
        )}
      >
        <div className="border-border/70 bg-background text-muted-foreground flex h-7 w-7 shrink-0 items-center justify-center rounded-md border">
          <MessageSquare className="h-3.5 w-3.5" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-foreground truncate text-sm leading-tight font-medium">{title}</h2>
          {compacting ? (
            <p className="text-muted-foreground flex items-center gap-1 text-xs leading-tight">
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
              {compactingLabel}
            </p>
          ) : subtitle ? (
            <p className="text-muted-foreground truncate text-xs leading-tight">{subtitle}</p>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-0.5">{actions}</div>
      </header>
    </TooltipProvider>
  )
}
