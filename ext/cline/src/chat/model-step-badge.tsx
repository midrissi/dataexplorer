import { cn } from '@4d/ui'
import { shortModelLabel } from './model-label'

/** Compact model chip shown on thinking / tool / assistant steps. */
export function ModelStepBadge({ modelId, className }: { modelId?: string; className?: string }) {
  const label = shortModelLabel(modelId)
  if (!label) return null
  return (
    <span
      className={cn(
        'shrink-0 rounded bg-muted/80 px-1 py-0.5 font-mono text-[9px] text-muted-foreground ring-1 ring-border/60',
        className
      )}
      title={modelId}
    >
      {label}
    </span>
  )
}
