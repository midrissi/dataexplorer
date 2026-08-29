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
import { useMemo, useState, type ReactNode } from 'react'
import { getGitService } from './git-runtime'
import type { GitChange } from './git-types'
import {
  scmStatusBadgeClass,
  scmStatusKind,
  scmStatusLabel,
  scmStatusLetter,
  splitRepoPath,
} from './scm-change-meta'

function resolveAbsolutePath(repoRelative: string): string | null {
  const root = getGitService().getStatus().repoRoot
  if (!root) return null
  const rel = repoRelative.replace(/\\/g, '/').replace(/^\/+/, '')
  return `${root.replace(/\\/g, '/').replace(/\/+$/, '')}/${rel}`
}

export function ScmChangeRow({
  change,
  staged,
  onOpen,
  onStage,
  onUnstage,
  onDiscard,
}: {
  change: GitChange
  staged: boolean
  onOpen: () => void
  onStage: () => void
  onUnstage: () => void
  onDiscard: () => void
}) {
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

  const openFile = () => {
    if (!canOpenFile || !absolutePath) return
    void executeCommand('4d.explorer.openFile', absolutePath)
  }

  const reveal = () => {
    if (!absolutePath) return
    revealInExplorer(absolutePath)
  }

  const actionsVisible = menuOpen || contextPos != null

  return (
    <div
      className={cn(
        'group relative flex min-h-6 items-center gap-1 rounded-sm px-1 py-0.5',
        'transition-colors hover:bg-muted/70 focus-within:bg-muted/70',
        actionsVisible && 'bg-muted/70'
      )}
      onContextMenu={(event) => {
        event.preventDefault()
        event.stopPropagation()
        setMenuOpen(false)
        setContextPos({ x: event.clientX, y: event.clientY })
      }}
    >
      <span
        className={cn(
          'inline-flex size-4 shrink-0 items-center justify-center rounded-[3px] font-mono text-[9px] font-semibold',
          scmStatusBadgeClass(kind)
        )}
        title={label}
        aria-label={label}
      >
        {letter}
      </span>

      <button
        type="button"
        className={cn(
          'min-w-0 flex-1 truncate rounded-sm text-left text-[11px] leading-snug outline-none',
          'focus-visible:ring-2 focus-visible:ring-ring'
        )}
        onClick={onOpen}
        title={`${change.path} — ${label}`}
      >
        <span className="font-medium text-foreground">{name}</span>
        {dir ? (
          <span className="ml-1 text-[10px] text-muted-foreground">{dir}</span>
        ) : null}
      </button>

      <div
        className={cn(
          'pointer-events-none absolute inset-y-0 right-0 flex items-center',
          'opacity-0 transition-opacity duration-100',
          'group-hover:opacity-100 group-focus-within:opacity-100',
          actionsVisible && 'opacity-100'
        )}
      >
        <div
          className={cn(
            'pointer-events-auto flex items-center gap-px pr-0.5 pl-5',
            'bg-gradient-to-l from-muted from-55% to-transparent'
          )}
        >
          {staged ? (
            <RowIconButton label="Unstage" onClick={onUnstage}>
              <Minus className="size-3" aria-hidden />
            </RowIconButton>
          ) : (
            <RowIconButton label="Stage" onClick={onStage}>
              <Plus className="size-3" aria-hidden />
            </RowIconButton>
          )}
          {showDiscard ? (
            <RowIconButton
              label="Discard"
              className="text-muted-foreground hover:text-destructive"
              onClick={onDiscard}
            >
              <RotateCcw className="size-3" aria-hidden />
            </RowIconButton>
          ) : null}
          <RowIconButton label="Open changes" onClick={onOpen}>
            <Diff className="size-3" aria-hidden />
          </RowIconButton>

          <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-5"
                title="More actions"
                aria-label={`More actions for ${name}`}
                onClick={(event) => event.stopPropagation()}
              >
                <MoreHorizontal className="size-3" aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-44" sideOffset={4}>
              <ScmChangeMenuItems
                staged={staged}
                canOpenFile={canOpenFile}
                showDiscard={showDiscard}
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
              canOpenFile={canOpenFile}
              showDiscard={showDiscard}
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
  onOpen: () => void
  onOpenFile: () => void
  onStage: () => void
  onUnstage: () => void
  onDiscard: () => void
  onReveal: () => void
}) {
  return (
    <>
      <DropdownMenuItem onSelect={onOpen}>Open Changes</DropdownMenuItem>
      <DropdownMenuItem disabled={!canOpenFile} onSelect={onOpenFile}>
        Open File
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      {staged ? (
        <DropdownMenuItem onSelect={onUnstage}>Unstage Changes</DropdownMenuItem>
      ) : (
        <DropdownMenuItem onSelect={onStage}>Stage Changes</DropdownMenuItem>
      )}
      {showDiscard ? (
        <DropdownMenuItem
          className="text-destructive focus:text-destructive"
          onSelect={onDiscard}
        >
          Discard Changes
        </DropdownMenuItem>
      ) : null}
      <DropdownMenuSeparator />
      <DropdownMenuItem disabled={!canOpenFile} onSelect={onReveal}>
        Reveal in Explorer View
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
