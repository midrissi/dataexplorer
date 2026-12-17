import { Button, cn } from '@4d/ui'
import { Copy, Focus, GitBranchPlus, Unlink } from 'lucide-react'
import { useTranslation } from '~/i18n'

type RelationsOrbitHoverMenuProps = {
  canMakeCenter: boolean
  canUnlink: boolean
  canDuplicate: boolean
  canCopy: boolean
  onMakeCenter: () => void
  onUnlink: () => void
  onDuplicate: () => void
  onCopy: () => void
  className?: string
}

/**
 * Node hover/selection actions. No floating tooltips — portals steal hover and
 * dismiss the menu before the click lands.
 */
export function RelationsOrbitHoverMenu({
  canMakeCenter,
  canUnlink,
  canDuplicate,
  canCopy,
  onMakeCenter,
  onUnlink,
  onDuplicate,
  onCopy,
  className,
}: RelationsOrbitHoverMenuProps) {
  const { t } = useTranslation()

  return (
    <div
      className={cn(
        'border-border/80 bg-background pointer-events-auto flex items-center gap-0.5 rounded-md border px-0.5 py-0.5 shadow-md',
        className
      )}
      data-testid="relations-orbit-hover-menu"
      role="toolbar"
      aria-label={t('entityOrbit.hoverActionsLabel')}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
    >
      {canMakeCenter ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="text-muted-foreground hover:text-foreground h-7 w-7"
          aria-label={t('entityOrbit.actionMakeCenter')}
          title={t('entityOrbit.actionMakeCenter')}
          onClick={onMakeCenter}
        >
          <Focus className="h-3.5 w-3.5" />
        </Button>
      ) : null}
      {canCopy ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="text-muted-foreground hover:text-foreground h-7 w-7"
          aria-label={t('entityOrbit.actionCopyKey')}
          title={t('entityOrbit.actionCopyKey')}
          onClick={onCopy}
        >
          <Copy className="h-3.5 w-3.5" />
        </Button>
      ) : null}
      {canDuplicate ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="text-muted-foreground hover:text-foreground h-7 w-7"
          aria-label={t('entityOrbit.actionDuplicate')}
          title={t('entityOrbit.actionDuplicate')}
          onClick={onDuplicate}
        >
          <GitBranchPlus className="h-3.5 w-3.5" />
        </Button>
      ) : null}
      {canUnlink ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="text-muted-foreground hover:text-destructive h-7 w-7"
          aria-label={t('entityOrbit.unlink')}
          title={t('entityOrbit.unlink')}
          onClick={onUnlink}
        >
          <Unlink className="h-3.5 w-3.5" />
        </Button>
      ) : null}
    </div>
  )
}
