import {
  Button,
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@4d/ui'
import { ChevronRight, Folder, Minus, MoreHorizontal, Plus, RotateCcw } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { splitRepoPath } from './scm-change-meta'
import { useGitT } from './use-git-t'
import type { ScmSelectModifiers } from './use-scm-path-selection'

/** Collapsed untracked directory row — expand to list files, or stage/discard the tree. */
export function ScmFolderRow({
  path,
  count,
  selected,
  showActions,
  actionCount,
  onSelect,
  onExpand,
  onStage,
  onUnstage,
  onDiscard,
  staged = false,
}: {
  path: string
  count: number
  selected: boolean
  showActions: boolean
  actionCount: number
  onSelect: (mods: ScmSelectModifiers) => void
  onExpand: () => void
  onStage: () => void
  onUnstage: () => void
  onDiscard: () => void
  staged?: boolean
}) {
  const t = useGitT()
  const { dir, name } = splitRepoPath(path)
  const [menuOpen, setMenuOpen] = useState(false)
  const [contextPos, setContextPos] = useState<{ x: number; y: number } | null>(null)

  const bulk = actionCount > 1
  const countLabel = String(actionCount)
  const stageLabel = bulk ? t('ui.stageSelected', { count: countLabel }) : t('ui.stage')
  const unstageLabel = bulk ? t('ui.unstageSelected', { count: countLabel }) : t('ui.unstage')
  const discardLabel = bulk ? t('ui.discardSelected', { count: countLabel }) : t('ui.discard')
  const actionsVisible = showActions || menuOpen || contextPos != null

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: row hosts multi-select click + context menu
    // biome-ignore lint/a11y/useKeyWithClickEvents: keyboard via expand button / list ⌘A
    <div
      className={cn(
        'group relative flex min-h-6 items-center gap-1 rounded-sm px-1 py-0.5',
        'focus-within:bg-muted/70 hover:bg-muted/70 transition-colors',
        selected && 'bg-primary/10 focus-within:bg-primary/15 hover:bg-primary/15',
        actionsVisible && !selected && 'bg-muted/70'
      )}
      data-selected={selected || undefined}
      onClick={(event) => {
        if ((event.target as HTMLElement).closest('button')) return
        onSelect({
          metaKey: event.metaKey,
          ctrlKey: event.ctrlKey,
          shiftKey: event.shiftKey,
        })
      }}
      onContextMenu={(event) => {
        event.preventDefault()
        event.stopPropagation()
        if (!selected) {
          onSelect({ metaKey: false, ctrlKey: false, shiftKey: false })
        }
        setMenuOpen(false)
        setContextPos({ x: event.clientX, y: event.clientY })
      }}
    >
      <span
        className="bg-success/15 text-success inline-flex size-4 shrink-0 items-center justify-center rounded-[3px]"
        title={t('ui.untrackedFolder', { count: String(count) })}
      >
        <Folder className="size-2.5" aria-hidden />
      </span>

      <button
        type="button"
        className={cn(
          'min-w-0 flex-1 truncate rounded-sm text-left text-[11px] leading-snug outline-none',
          'focus-visible:ring-ring focus-visible:ring-2'
        )}
        onClick={(event) => {
          event.stopPropagation()
          const mods = {
            metaKey: event.metaKey,
            ctrlKey: event.ctrlKey,
            shiftKey: event.shiftKey,
          }
          onSelect(mods)
          if (!mods.metaKey && !mods.ctrlKey && !mods.shiftKey) onExpand()
        }}
        title={`${path}/ — ${t('ui.untrackedFolder', { count: String(count) })}`}
      >
        <span className="text-foreground font-medium">{name}/</span>
        {dir ? <span className="text-muted-foreground ml-1 text-[10px]">{dir}</span> : null}
        <span className="text-muted-foreground ml-1.5 text-[10px] tabular-nums">
          {t('ui.fileCount', { count: String(count) })}
        </span>
      </button>

      <div
        className={cn(
          'pointer-events-none absolute inset-y-0 right-0 flex items-center',
          'opacity-0 transition-opacity duration-100',
          'group-focus-within:opacity-100 group-hover:opacity-100',
          actionsVisible && 'opacity-100'
        )}
      >
        <div
          className={cn(
            'pointer-events-auto flex items-center gap-px pr-0.5 pl-5',
            selected ? 'bg-primary/10' : 'bg-muted'
          )}
        >
          {staged ? (
            <RowIconButton label={unstageLabel} onClick={onUnstage}>
              <Minus className="size-3" aria-hidden />
            </RowIconButton>
          ) : (
            <RowIconButton label={stageLabel} onClick={onStage}>
              <Plus className="size-3" aria-hidden />
            </RowIconButton>
          )}
          <RowIconButton
            label={discardLabel}
            className="text-muted-foreground hover:text-destructive"
            onClick={onDiscard}
          >
            <RotateCcw className="size-3" aria-hidden />
          </RowIconButton>
          {!bulk ? (
            <RowIconButton label={t('ui.showFolderFiles')} onClick={onExpand}>
              <ChevronRight className="size-3" aria-hidden />
            </RowIconButton>
          ) : null}

          <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-5"
                title={t('ui.moreActions')}
                aria-label={t('ui.moreActionsFor', { name: `${name}/` })}
                onClick={(event) => event.stopPropagation()}
              >
                <MoreHorizontal className="size-3" aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-44" sideOffset={4}>
              <FolderMenuItems
                staged={staged}
                bulk={bulk}
                stageLabel={stageLabel}
                unstageLabel={unstageLabel}
                discardLabel={discardLabel}
                onExpand={onExpand}
                onStage={onStage}
                onUnstage={onUnstage}
                onDiscard={onDiscard}
              />
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {contextPos ? (
        <DropdownMenu
          open
          onOpenChange={(open) => {
            if (!open) setContextPos(null)
          }}
        >
          <DropdownMenuContent
            className="min-w-44"
            style={{ position: 'fixed', left: contextPos.x, top: contextPos.y }}
            onCloseAutoFocus={(event) => event.preventDefault()}
          >
            <FolderMenuItems
              staged={staged}
              bulk={bulk}
              stageLabel={stageLabel}
              unstageLabel={unstageLabel}
              discardLabel={discardLabel}
              onExpand={onExpand}
              onStage={onStage}
              onUnstage={onUnstage}
              onDiscard={onDiscard}
            />
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </div>
  )
}

function FolderMenuItems({
  staged,
  bulk,
  stageLabel,
  unstageLabel,
  discardLabel,
  onExpand,
  onStage,
  onUnstage,
  onDiscard,
}: {
  staged: boolean
  bulk: boolean
  stageLabel: string
  unstageLabel: string
  discardLabel: string
  onExpand: () => void
  onStage: () => void
  onUnstage: () => void
  onDiscard: () => void
}) {
  const t = useGitT()
  return (
    <>
      {!bulk ? (
        <>
          <DropdownMenuItem onSelect={onExpand}>{t('ui.showFolderFiles')}</DropdownMenuItem>
          <DropdownMenuSeparator />
        </>
      ) : null}
      {staged ? (
        <DropdownMenuItem onSelect={onUnstage}>{unstageLabel}</DropdownMenuItem>
      ) : (
        <DropdownMenuItem onSelect={onStage}>{stageLabel}</DropdownMenuItem>
      )}
      <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={onDiscard}>
        {discardLabel}
      </DropdownMenuItem>
    </>
  )
}

function RowIconButton({
  label,
  children,
  className,
  onClick,
}: {
  label: string
  children: ReactNode
  className?: string
  onClick: () => void
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className={cn('size-5', className)}
      title={label}
      aria-label={label}
      onClick={(event) => {
        event.stopPropagation()
        onClick()
      }}
    >
      {children}
    </Button>
  )
}
