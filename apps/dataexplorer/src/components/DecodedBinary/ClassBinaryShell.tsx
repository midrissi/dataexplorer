import { cn } from '@4d/ui'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

export function ClassShell({
  icon: Icon,
  iconClassName,
  title,
  badges,
  actions,
  children,
  className,
}: {
  icon: LucideIcon
  iconClassName: string
  title: string
  badges?: ReactNode
  actions?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn('bg-muted/20 overflow-hidden rounded-md border text-xs', className)}>
      <div className="bg-muted/30 flex items-start gap-2 border-b p-2">
        <div
          className={cn(
            'bg-background flex h-7 w-7 shrink-0 items-center justify-center rounded-md border',
            iconClassName
          )}
        >
          <Icon className="h-3.5 w-3.5" />
        </div>
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-xs font-medium">{title}</span>
            {badges}
          </div>
        </div>
        {actions}
      </div>
      <div className="space-y-2 p-2">{children}</div>
    </div>
  )
}

export function Field({
  label,
  value,
  mono = true,
}: {
  label: string
  value: ReactNode
  mono?: boolean
}) {
  return (
    <div className="bg-background/60 space-y-0.5 rounded-md border px-2 py-1.5">
      <dt className="text-muted-foreground text-[10px] tracking-wider uppercase">{label}</dt>
      <dd
        className={cn('truncate text-[11px]', mono && 'font-mono')}
        title={typeof value === 'string' ? value : undefined}
      >
        {value}
      </dd>
    </div>
  )
}
