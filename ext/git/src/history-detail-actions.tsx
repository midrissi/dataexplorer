import { Button } from '@4d/ui'
import { Cherry, FileDiff, RotateCcw, Undo2 } from 'lucide-react'
import { useGitT } from './use-git-t'

export function HistoryDetailActions({
  busy,
  onOpenChanges,
  onCheckout,
  onCherryPick,
  onRevert,
}: {
  busy: boolean
  onOpenChanges?: () => void
  onCheckout: () => void
  onCherryPick: () => void
  onRevert: () => void
}) {
  const t = useGitT()
  return (
    <div className="flex flex-wrap gap-1.5">
      {onOpenChanges ? (
        <Button
          type="button"
          size="sm"
          className="h-7 gap-1.5 px-2.5 text-[11px]"
          disabled={busy}
          onClick={onOpenChanges}
        >
          <FileDiff className="size-3.5" aria-hidden />
          {t('ui.openChanges')}
        </Button>
      ) : null}
      <Button
        type="button"
        size="sm"
        variant="secondary"
        className="h-7 gap-1.5 px-2.5 text-[11px]"
        disabled={busy}
        onClick={onCheckout}
      >
        <Undo2 className="size-3.5" aria-hidden />
        {t('ui.checkout')}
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
        {t('ui.cherryPick')}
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
        {t('ui.revert')}
      </Button>
    </div>
  )
}
