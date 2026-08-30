import { cn } from '@4d/ui'
import type { ReactNode } from 'react'

type Props = {
  children: ReactNode
  className?: string
  title?: string
}

export function MetaPill({ children, className, title }: Props) {
  return (
    <span
      title={title}
      className={cn(
        'inline-flex h-3.5 shrink-0 items-center rounded border border-border/50 bg-muted/40 px-1 font-medium text-[9px] text-muted-foreground tabular-nums leading-none',
        className
      )}
    >
      {children}
    </span>
  )
}
