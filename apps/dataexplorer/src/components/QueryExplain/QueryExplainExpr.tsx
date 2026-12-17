import { cn } from '@4d/ui'

export function QueryExplainExpr({
  left,
  operator,
  right,
  className,
}: {
  left: string
  operator: string
  right: string
  className?: string
}) {
  const title = `${left} ${operator} ${right}`
  return (
    <span
      title={title}
      className={cn(
        'bg-muted/70 text-foreground/90 inline-flex max-w-full min-w-0 items-center gap-1 overflow-hidden rounded-sm px-1 py-px font-mono text-[10px] leading-none',
        className
      )}
    >
      <span className="min-w-0 truncate" translate="no">
        {left}
      </span>
      <span className="text-muted-foreground shrink-0">{operator}</span>
      <span className="min-w-0 truncate" translate="no">
        {right}
      </span>
    </span>
  )
}
