import { Button, cn } from '@4d/ui'
import { ChevronDown, Folder, FolderOpen, Minus, Plus, RotateCcw } from 'lucide-react'
import { useGitT } from './use-git-t'
import type { ScmSelectModifiers } from './use-scm-path-selection'

/** Directory row in SCM tree view (expand/collapse + bulk actions). */
export function ScmTreeDirRow({
  path,
  name,
  count,
  depth,
  expanded,
  selected,
  showActions,
  actionCount,
  staged,
  onSelect,
  onToggle,
  onStage,
  onUnstage,
  onDiscard,
}: {
  path: string
  name: string
  count: number
  depth: number
  expanded: boolean
  selected: boolean
  showActions: boolean
  actionCount: number
  staged: boolean
  onSelect: (mods: ScmSelectModifiers) => void
  onToggle: () => void
  onStage: () => void
  onUnstage: () => void
  onDiscard: () => void
}) {
  const t = useGitT()
  const bulk = actionCount > 1
  const countLabel = String(actionCount)
  const stageLabel = bulk ? t('ui.stageSelected', { count: countLabel }) : t('ui.stage')
  const unstageLabel = bulk ? t('ui.unstageSelected', { count: countLabel }) : t('ui.unstage')
  const discardLabel = bulk ? t('ui.discardSelected', { count: countLabel }) : t('ui.discard')
  const actionsVisible = showActions

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: row hosts multi-select + toggle
    // biome-ignore lint/a11y/useKeyWithClickEvents: keyboard via toggle button
    <div
      className={cn(
        'group relative flex min-h-6 items-center gap-0.5 rounded-sm py-0.5 pr-1',
        'transition-colors focus-within:bg-muted/70 hover:bg-muted/70',
        selected && 'bg-primary/10 focus-within:bg-primary/15 hover:bg-primary/15',
        actionsVisible && !selected && 'bg-muted/70'
      )}
      style={{ paddingLeft: `${4 + depth * 12}px` }}
      data-selected={selected || undefined}
      onClick={(event) => {
        if ((event.target as HTMLElement).closest('button')) return
        onSelect({
          metaKey: event.metaKey,
          ctrlKey: event.ctrlKey,
          shiftKey: event.shiftKey,
        })
      }}
    >
      <button
        type="button"
        className="inline-flex size-4 shrink-0 items-center justify-center rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        aria-expanded={expanded}
        aria-label={expanded ? t('ui.collapseFolder') : t('ui.expandFolder')}
        title={expanded ? t('ui.collapseFolder') : t('ui.expandFolder')}
        onClick={(event) => {
          event.stopPropagation()
          onToggle()
        }}
      >
        <ChevronDown
          className={cn('size-3 transition-transform', !expanded && '-rotate-90')}
          aria-hidden
        />
      </button>

      <span className="inline-flex size-4 shrink-0 items-center justify-center text-muted-foreground">
        {expanded ? (
          <FolderOpen className="size-3" aria-hidden />
        ) : (
          <Folder className="size-3" aria-hidden />
        )}
      </span>

      <button
        type="button"
        className={cn(
          'min-w-0 flex-1 truncate rounded-sm text-left text-[11px] leading-snug outline-none',
          'focus-visible:ring-2 focus-visible:ring-ring'
        )}
        onClick={(event) => {
          event.stopPropagation()
          const mods = {
            metaKey: event.metaKey,
            ctrlKey: event.ctrlKey,
            shiftKey: event.shiftKey,
          }
          onSelect(mods)
          if (!mods.metaKey && !mods.ctrlKey && !mods.shiftKey) onToggle()
        }}
        title={path || name}
      >
        <span className="font-medium text-foreground">{name}</span>
        <span className="ml-1.5 text-[10px] text-muted-foreground tabular-nums">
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
        </div>
      </div>
    </div>
  )
}

function RowIconButton({
  label,
  children,
  className,
  onClick,
}: {
  label: string
  children: React.ReactNode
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
