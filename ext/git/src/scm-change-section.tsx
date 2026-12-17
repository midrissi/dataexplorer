import { Button, cn } from '@4d/ui'
import { ChevronDown } from 'lucide-react'
import { type ReactNode, useState } from 'react'

export function ScmChangeSection({
  title,
  count,
  defaultOpen = true,
  tone = 'default',
  actions,
  children,
}: {
  title: string
  count: number
  defaultOpen?: boolean
  tone?: 'default' | 'success' | 'danger'
  actions?: ReactNode
  children: ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  if (count === 0) return null

  const toneClass =
    tone === 'danger'
      ? 'text-destructive'
      : tone === 'success'
        ? 'text-success'
        : 'text-muted-foreground'

  return (
    <section className="mb-2">
      <div className="bg-background/95 sticky top-0 z-[1] flex items-center gap-1 px-1 py-0.5 backdrop-blur-sm">
        <button
          type="button"
          className={cn(
            'flex min-w-0 flex-1 items-center gap-1 rounded-sm px-1 py-0.5 text-left',
            'hover:bg-muted/60 focus-visible:ring-ring transition-colors outline-none focus-visible:ring-2'
          )}
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          <ChevronDown
            className={cn(
              'text-muted-foreground size-3 shrink-0 transition-transform duration-150',
              !open && '-rotate-90'
            )}
            aria-hidden
          />
          <span
            className={cn('truncate text-[10px] font-semibold tracking-wider uppercase', toneClass)}
          >
            {title}
          </span>
          <span
            className={cn(
              'ml-1 inline-flex min-w-4 items-center justify-center rounded-full px-1.5 py-px',
              'bg-muted text-muted-foreground font-mono text-[10px] tabular-nums'
            )}
          >
            {count}
          </span>
        </button>
        {actions ? (
          <div className="flex shrink-0 items-center gap-0.5 pr-0.5">{actions}</div>
        ) : null}
      </div>
      {open ? <div className="border-border/50 mt-px ml-2 border-l pl-1">{children}</div> : null}
    </section>
  )
}

export function ScmSectionAction({
  children,
  onClick,
}: {
  children: ReactNode
  onClick: () => void
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="text-muted-foreground hover:text-foreground h-5 px-1.5 text-[10px]"
      onClick={onClick}
    >
      {children}
    </Button>
  )
}
