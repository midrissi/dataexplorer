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
    <div className="border-border bg-muted/15 flex shrink-0 items-center gap-2 border-b px-2 py-1.5">
      <div className="min-w-0 flex-1">
        <p className="text-foreground truncate text-[11px] font-semibold">{title}</p>
        <p className="text-muted-foreground truncate text-[10px]">{path}</p>
      </div>
      <p
        className={
          remainingUrgent
            ? 'text-warning shrink-0 text-[11px] font-medium tabular-nums'
            : 'text-muted-foreground shrink-0 text-[11px] font-medium tabular-nums'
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
