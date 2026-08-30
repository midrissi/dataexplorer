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
      <div className="sticky top-0 z-[1] flex items-center gap-1 bg-background/95 px-1 py-0.5 backdrop-blur-sm">
        <button
          type="button"
          className={cn(
            'flex min-w-0 flex-1 items-center gap-1 rounded-sm px-1 py-0.5 text-left',
            'outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring'
          )}
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          <ChevronDown
            className={cn(
              'size-3 shrink-0 text-muted-foreground transition-transform duration-150',
              !open && '-rotate-90'
            )}
            aria-hidden
          />
          <span
            className={cn('truncate font-semibold text-[10px] uppercase tracking-wider', toneClass)}
          >
            {title}
          </span>
          <span
            className={cn(
              'ml-1 inline-flex min-w-4 items-center justify-center rounded-full px-1.5 py-px',
              'bg-muted font-mono text-[10px] text-muted-foreground tabular-nums'
            )}
          >
            {count}
          </span>
        </button>
        {actions ? (
          <div className="flex shrink-0 items-center gap-0.5 pr-0.5">{actions}</div>
        ) : null}
      </div>
      {open ? <div className="mt-px ml-2 border-border/50 border-l pl-1">{children}</div> : null}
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
      className="h-5 px-1.5 text-[10px] text-muted-foreground hover:text-foreground"
      onClick={onClick}
    >
      {children}
    </Button>
  )
}
