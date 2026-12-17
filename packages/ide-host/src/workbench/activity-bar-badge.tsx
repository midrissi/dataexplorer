import type { ViewBadge } from '@4d/ide-extension-api'
import { cn } from '@4d/ui'
import { formatViewBadgeValue } from './format-view-badge-value'

const SEVERITY_CLASS: Record<NonNullable<ViewBadge['severity']>, string> = {
  default: 'bg-primary text-primary-foreground shadow-primary/25',
  warning: 'bg-warning text-warning-foreground shadow-warning/30',
  error: 'bg-destructive text-destructive-foreground shadow-destructive/30',
}

/** Compact count tag overlaid on an activity-bar icon. */
export function ActivityBarBadge({ badge }: { badge: ViewBadge }) {
  const label = formatViewBadgeValue(badge.value)
  if (!label) return null

  const severity = badge.severity ?? 'default'
  const wide = label.length > 2

  return (
    <span
      className={cn(
        'pointer-events-none absolute -top-0.5 -right-0.5 z-10',
        'flex h-3.5 min-w-3.5 items-center justify-center rounded-full',
        'text-[9px] leading-none font-semibold tracking-tight tabular-nums',
        'ring-sidebar shadow-sm ring-2',
        'fade-in-0 zoom-in-90 animate-in duration-200',
        wide ? 'px-1' : 'px-0.5',
        SEVERITY_CLASS[severity]
      )}
      aria-hidden
    >
      {label}
    </span>
  )
}
