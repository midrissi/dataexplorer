import { useWorkbenchStore } from '@4d/ide-host'
import {
  Button,
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@4d/ui'
import { Diff, Minus, MoreHorizontal, Plus, RotateCcw } from 'lucide-react'
import { type ReactNode, useMemo, useState } from 'react'
import { tryGetGitService } from './git-runtime'
import type { GitChange } from './git-types'
import {
  scmStatusBadgeClass,
  scmStatusKind,
  scmStatusLabel,
  scmStatusLetter,
  splitRepoPath,
} from './scm-change-meta'
import { useGitT } from './use-git-t'
import type { ScmSelectModifiers } from './use-scm-path-selection'

function resolveAbsolutePath(repoRelative: string): string | null {
  const root = tryGetGitService()?.getStatus().repoRoot
  if (!root) return null
  const rel = repoRelative.replace(/\\/g, '/').replace(/^\/+/, '')
  return `${root.replace(/\\/g, '/').replace(/\/+$/, '')}/${rel}`
}

export function ScmChangeRow({
  change,
  staged,
  selected,
  showActions,
  actionCount,
  depth = 0,
  hidePath = false,
  onSelect,
  onOpen,
  onStage,
  onUnstage,
  onDiscard,
}: {
  change: GitChange
  staged: boolean
  selected: boolean
  /** When true, hover/focus action chrome is visible (VS Code: hovered or first selected). */
  showActions: boolean
  /** How many paths stage/unstage/discard will affect (1 = single). */
  actionCount: number
  /** Indentation level when rendering inside a tree. */
  depth?: number
  /** Tree mode: show basename only (path is implied by ancestors). */
  hidePath?: boolean
  onSelect: (mods: ScmSelectModifiers) => void
  onOpen: () => void
  onStage: () => void
  onUnstage: () => void
  onDiscard: () => void
}) {
  const t = useGitT()
  const kind = scmStatusKind(change)
  const letter = scmStatusLetter(change)
  const label = scmStatusLabel(change)
  const { dir, name } = splitRepoPath(change.path)
  const executeCommand = useWorkbenchStore((s) => s.executeCommand)
  const revealInExplorer = useWorkbenchStore((s) => s.revealInExplorer)

  const [menuOpen, setMenuOpen] = useState(false)
  const [contextPos, setContextPos] = useState<{ x: number; y: number } | null>(null)

  const absolutePath = useMemo(() => resolveAbsolutePath(change.path), [change.path])
  const canOpenFile = kind !== 'deleted' && absolutePath != null
  const showDiscard = !staged && kind !== 'deleted'
  const bulk = actionCount > 1
  const countLabel = String(actionCount)

  const openFile = () => {
    if (!canOpenFile || !absolutePath) return
    void executeCommand('4d.explorer.openFile', absolutePath)
  }

  const reveal = () => {
    if (!absolutePath) return
    revealInExplorer(absolutePath)
  }

  const actionsVisible = showActions || menuOpen || contextPos != null

  const stageLabel = bulk ? t('ui.stageSelected', { count: countLabel }) : t('ui.stage')
  const unstageLabel = bulk ? t('ui.unstageSelected', { count: countLabel }) : t('ui.unstage')
  const discardLabel = bulk ? t('ui.discardSelected', { count: countLabel }) : t('ui.discard')

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: row hosts multi-select click + context menu
    // biome-ignore lint/a11y/useKeyWithClickEvents: keyboard selection via filename button / list ⌘A
    <div
      className={cn(
        'group relative flex min-h-6 items-center gap-1 rounded-sm py-0.5 pr-1',
        'transition-colors focus-within:bg-muted/70 hover:bg-muted/70',
        selected && 'bg-primary/10 focus-within:bg-primary/15 hover:bg-primary/15',
        actionsVisible && !selected && 'bg-muted/70'
      )}
      style={depth > 0 ? { paddingLeft: `${4 + depth * 12}px` } : { paddingLeft: '4px' }}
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
        className={cn(
          'inline-flex size-4 shrink-0 items-center justify-center rounded-[3px] font-mono font-semibold text-[9px]',
          scmStatusBadgeClass(kind)
        )}
        title={label}
      >
        {letter}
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
          if (!mods.metaKey && !mods.ctrlKey && !mods.shiftKey) onOpen()
        }}
        title={`${change.path} — ${label}`}
      >
        <span className="font-medium text-foreground">{name}</span>
        {!hidePath && dir ? (
          <span className="ml-1 text-[10px] text-muted-foreground">{dir}</span>
        ) : null}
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
          {showDiscard ? (
            <RowIconButton
              label={discardLabel}
              className="text-muted-foreground hover:text-destructive"
              onClick={onDiscard}
            >
              <RotateCcw className="size-3" aria-hidden />
            </RowIconButton>
          ) : null}
          {!bulk ? (
            <RowIconButton label={t('ui.openChanges')} onClick={onOpen}>
              <Diff className="size-3" aria-hidden />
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
                aria-label={t('ui.moreActionsFor', { name })}
                onClick={(event) => event.stopPropagation()}
              >
                <MoreHorizontal className="size-3" aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-44" sideOffset={4}>
              <ScmChangeMenuItems
                staged={staged}
                canOpenFile={canOpenFile && !bulk}
                showDiscard={showDiscard}
                bulk={bulk}
                stageLabel={stageLabel}
                unstageLabel={unstageLabel}
                discardLabel={discardLabel}
                onOpen={onOpen}
                onOpenFile={openFile}
                onStage={onStage}
                onUnstage={onUnstage}
                onDiscard={onDiscard}
                onReveal={reveal}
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
            <ScmChangeMenuItems
              staged={staged}
              canOpenFile={canOpenFile && !bulk}
              showDiscard={showDiscard}
              bulk={bulk}
              stageLabel={stageLabel}
              unstageLabel={unstageLabel}
              discardLabel={discardLabel}
              onOpen={onOpen}
              onOpenFile={openFile}
              onStage={onStage}
              onUnstage={onUnstage}
              onDiscard={onDiscard}
              onReveal={reveal}
            />
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </div>
  )
}

function ScmChangeMenuItems({
  staged,
  canOpenFile,
  showDiscard,
  bulk,
  stageLabel,
  unstageLabel,
  discardLabel,
  onOpen,
  onOpenFile,
  onStage,
  onUnstage,
  onDiscard,
  onReveal,
}: {
  staged: boolean
  canOpenFile: boolean
  showDiscard: boolean
  bulk: boolean
  stageLabel: string
  unstageLabel: string
  discardLabel: string
  onOpen: () => void
  onOpenFile: () => void
  onStage: () => void
  onUnstage: () => void
  onDiscard: () => void
  onReveal: () => void
}) {
  const t = useGitT()
  return (
    <>
      {!bulk ? (
        <>
          <DropdownMenuItem onSelect={onOpen}>{t('ui.openChanges')}</DropdownMenuItem>
          <DropdownMenuItem disabled={!canOpenFile} onSelect={onOpenFile}>
            {t('ui.openFile')}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
        </>
      ) : null}
      {staged ? (
        <DropdownMenuItem onSelect={onUnstage}>{unstageLabel}</DropdownMenuItem>
      ) : (
        <DropdownMenuItem onSelect={onStage}>{stageLabel}</DropdownMenuItem>
      )}
      {showDiscard ? (
        <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={onDiscard}>
          {discardLabel}
        </DropdownMenuItem>
      ) : null}
      {!bulk ? (
        <>
          <DropdownMenuSeparator />
          <DropdownMenuItem disabled={!canOpenFile} onSelect={onReveal}>
            {t('ui.revealInExplorer')}
          </DropdownMenuItem>
        </>
      ) : null}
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
