import { cn } from '@4d/ui'
import { shortModelLabel } from './model-label'

/** Compact model chip shown on thinking / tool / assistant steps. */
export function ModelStepBadge({ modelId, className }: { modelId?: string; className?: string }) {
  const label = shortModelLabel(modelId)
  if (!label) return null
  return (
    <span
      className={cn(
        'bg-muted/80 text-muted-foreground ring-border/60 shrink-0 rounded px-1 py-0.5 font-mono text-[9px] ring-1',
        className
      )}
      title={modelId}
    >
      {label}
    </span>
  )
}
