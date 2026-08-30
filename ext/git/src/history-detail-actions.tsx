import { Button, cn, Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@4d/ui'
import { Cherry, FileDiff, FileText, RotateCcw, Undo2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { useGitT } from './use-git-t'

function ActionIconButton({
  label,
  className,
  disabled,
  onClick,
  children,
}: {
  label: string
  className?: string
  disabled?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={cn(
            'size-7 bg-transparent shadow-none',
            'hover:bg-muted/70 focus-visible:bg-muted/70',
            className
          )}
          disabled={disabled}
          aria-label={label}
          onClick={onClick}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  )
}

export function HistoryDetailActions({
  busy,
  onOpenChanges,
  onOpenFileAtCommit,
  onCheckout,
  onCherryPick,
  onRevert,
}: {
  busy: boolean
  onOpenChanges?: () => void
  onOpenFileAtCommit?: () => void
  onCheckout: () => void
  onCherryPick: () => void
  onRevert: () => void
}) {
  const t = useGitT()
  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex flex-wrap items-center justify-end gap-0.5">
        {onOpenChanges ? (
          <ActionIconButton
            label={t('ui.openChanges')}
            className="text-primary hover:bg-primary/10 hover:text-primary"
            disabled={busy}
            onClick={onOpenChanges}
          >
            <FileDiff className="size-3.5" aria-hidden />
          </ActionIconButton>
        ) : null}
        {onOpenFileAtCommit ? (
          <ActionIconButton
            label={t('ui.openFileAtCommit')}
            className="text-primary hover:bg-primary/10 hover:text-primary"
            disabled={busy}
            onClick={onOpenFileAtCommit}
          >
            <FileText className="size-3.5" aria-hidden />
          </ActionIconButton>
        ) : null}
        <ActionIconButton
          label={t('ui.checkout')}
          className="text-foreground/80 hover:text-foreground"
          disabled={busy}
          onClick={onCheckout}
        >
          <Undo2 className="size-3.5" aria-hidden />
        </ActionIconButton>
        <ActionIconButton
          label={t('ui.cherryPick')}
          className="text-foreground/80 hover:text-foreground"
          disabled={busy}
          onClick={onCherryPick}
        >
          <Cherry className="size-3.5" aria-hidden />
        </ActionIconButton>
        <ActionIconButton
          label={t('ui.revert')}
          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
          disabled={busy}
          onClick={onRevert}
        >
          <RotateCcw className="size-3.5" aria-hidden />
        </ActionIconButton>
      </div>
    </TooltipProvider>
  )
}
