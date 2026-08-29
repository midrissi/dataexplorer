import { Button } from '@4d/ui'
import { Undo2 } from 'lucide-react'

export function MergeResultHeader({
  title,
  path,
  remainingLabel,
  undoLabel,
  canUndo,
  remainingUrgent,
  onUndo,
}: {
  title: string
  path: string
  remainingLabel: string
  undoLabel: string
  canUndo: boolean
  remainingUrgent: boolean
  onUndo: () => void
}) {
  return (
    <div className="flex shrink-0 items-center gap-2 border-border border-b bg-muted/15 px-2 py-1.5">
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-[11px] text-foreground">{title}</p>
        <p className="truncate text-[10px] text-muted-foreground">{path}</p>
      </div>
      <p
        className={
          remainingUrgent
            ? 'shrink-0 font-medium text-[11px] text-warning tabular-nums'
            : 'shrink-0 font-medium text-[11px] text-muted-foreground tabular-nums'
        }
      >
        {remainingLabel}
      </p>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-7"
        title={undoLabel}
        aria-label={undoLabel}
        disabled={!canUndo}
        onClick={onUndo}
      >
        <Undo2 className="size-3.5" aria-hidden />
      </Button>
    </div>
  )
}
