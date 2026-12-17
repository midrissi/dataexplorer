import { cn } from '@4d/ui'
import type { ElementType } from 'react'

export type WelcomeStatCardProps = {
  icon: ElementType
  label: string
  value: string | number
  subtext?: string
  className?: string
}

export function WelcomeStatCard({
  icon: Icon,
  label,
  value,
  subtext,
  className,
}: WelcomeStatCardProps) {
  return (
    <div
      className={cn('bg-card hover:bg-card/90 rounded-md border p-3 transition-colors', className)}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-muted-foreground text-sm">{label}</p>
          <p className="text-foreground mt-1 truncate text-2xl font-semibold">{value}</p>
          {subtext && (
            <p className="text-muted-foreground mt-0.5 truncate text-xs" title={subtext}>
              {subtext}
            </p>
          )}
        </div>
        <div className="bg-primary/10 shrink-0 rounded-lg p-2">
          <Icon className="text-primary h-5 w-5" />
        </div>
      </div>
    </div>
  )
}
