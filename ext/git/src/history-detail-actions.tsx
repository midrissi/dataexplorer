import { Button } from '@4d/ui'
import { Cherry, RotateCcw, Undo2 } from 'lucide-react'

export function HistoryDetailActions({
  busy,
  onCheckout,
  onCherryPick,
  onRevert,
}: {
  busy: boolean
  onCheckout: () => void
  onCherryPick: () => void
  onRevert: () => void
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      <Button
        type="button"
        size="sm"
        variant="secondary"
        className="h-7 gap-1.5 px-2.5 text-[11px]"
        disabled={busy}
        onClick={onCheckout}
      >
        <Undo2 className="size-3.5" aria-hidden />
        Checkout
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="h-7 gap-1.5 px-2.5 text-[11px]"
        disabled={busy}
        onClick={onCherryPick}
      >
        <Cherry className="size-3.5" aria-hidden />
        Cherry-pick
      </Button>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="h-7 gap-1.5 px-2.5 text-[11px] text-destructive hover:bg-destructive/10 hover:text-destructive"
        disabled={busy}
        onClick={onRevert}
      >
        <RotateCcw className="size-3.5" aria-hidden />
        Revert
      </Button>
    </div>
  )
}
