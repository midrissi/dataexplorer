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
        'border-border/50 bg-muted/40 text-muted-foreground inline-flex h-3.5 shrink-0 items-center rounded border px-1 text-[9px] leading-none font-medium tabular-nums',
        className
      )}
    >
      {children}
    </span>
  )
}
