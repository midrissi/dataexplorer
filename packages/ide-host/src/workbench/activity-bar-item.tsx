import type { ViewBadge } from '@4d/ide-extension-api'
import { cn } from '@4d/ui'
import type { LucideIcon } from 'lucide-react'
import { ActivityBarBadge } from './activity-bar-badge'

export function ActivityBarItem({
  title,
  active,
  Icon,
  badge,
  onSelect,
}: {
  title: string
  active: boolean
  Icon: LucideIcon
  badge?: ViewBadge
  onSelect: () => void
}) {
  const buttonTitle = badge?.tooltip ? `${title} — ${badge.tooltip}` : title
  const ariaLabel = badge?.tooltip ? `${title}, ${badge.tooltip}` : title

  return (
    <button
      type="button"
      title={buttonTitle}
      aria-label={ariaLabel}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'group relative flex size-10 items-center justify-center rounded-lg',
        'outline-none transition-colors duration-150',
        'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-sidebar',
        active
          ? 'bg-sidebar-accent text-sidebar-accent-foreground'
          : 'text-muted-foreground hover:bg-muted/80 hover:text-foreground'
      )}
      onClick={onSelect}
    >
      <span
        className={cn(
          'absolute top-1/2 left-0 h-5 w-0.5 -translate-y-1/2 rounded-full bg-primary',
          active ? 'opacity-100' : 'opacity-0 group-hover:opacity-40'
        )}
        aria-hidden
      />
      <Icon className="size-5" aria-hidden />
      {badge ? <ActivityBarBadge badge={badge} /> : null}
    </button>
  )
}
