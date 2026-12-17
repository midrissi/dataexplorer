import {
  Button,
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Input,
} from '@4d/ui'
import {
  ArrowDown,
  ArrowDownUp,
  ArrowUp,
  ChevronDown,
  CloudDownload,
  CloudUpload,
  FilePlus2,
  GitBranch,
  History,
  List,
  ListTree,
  MoreHorizontal,
  RefreshCw,
} from 'lucide-react'
import type { ScmTreeExpandState } from './scm-tree'
import { ScmTreeExpandToggle } from './scm-tree-expand-toggle'
import { useGitT } from './use-git-t'

export function ScmBranchHeader({
  branchLabel,
  ahead,
  behind,
  busy,
  viewAsTree,
  treeExpandState,
  onRefresh,
  onToggleBranches,
  onToggleViewMode,
  onToggleTreeExpand,
  onFetch,
  onPull,
  onPush,
  onSync,
  onStash,
  onPopStash,
  onCreateBranch,
  onShowHistory,
}: {
  branchLabel: string
  ahead: number
  behind: number
  busy: boolean
  viewAsTree: boolean
  /** When set (tree mode with folders), shows global expand/collapse-all. */
  treeExpandState?: ScmTreeExpandState | null
  onRefresh: () => void
  onToggleBranches: () => void
  onToggleViewMode: () => void
  onToggleTreeExpand?: () => void
  onFetch: () => void
  onPull: () => void
  onPush: () => void
  onSync: () => void
  onStash: () => void
  onPopStash: () => void
  onCreateBranch: () => void
  onShowHistory: () => void
}) {
  const t = useGitT()
  return (
    <div className="border-border bg-muted/10 flex shrink-0 items-center gap-0.5 border-b px-1.5 py-1.5">
      <button
        type="button"
        className={cn(
          'flex min-w-0 flex-1 items-center gap-1.5 rounded-md px-1.5 py-1 text-left text-xs',
          'hover:bg-muted focus-visible:ring-ring transition-colors outline-none focus-visible:ring-2'
        )}
        onClick={onToggleBranches}
        title={t('ui.switchBranch')}
        aria-label={t('ui.currentBranchAria', { branch: branchLabel })}
      >
        <GitBranch className="text-primary size-3.5 shrink-0" aria-hidden />
        <span className="min-w-0 truncate font-semibold">{branchLabel}</span>
        <ChevronDown className="text-muted-foreground size-3 shrink-0" aria-hidden />
      </button>

      {ahead > 0 || behind > 0 ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 gap-1 px-1.5 font-mono text-[10px] tabular-nums"
          disabled={busy}
          title={[
            behind > 0 ? t('ui.toPull', { count: String(behind) }) : null,
            ahead > 0 ? t('ui.toPush', { count: String(ahead) }) : null,
            t('ui.clickToSync'),
          ]
            .filter(Boolean)
            .join(' · ')}
          aria-label={t('ui.syncAria', { behind: String(behind), ahead: String(ahead) })}
          onClick={() => {
            if (behind > 0 && ahead === 0) onPull()
            else if (ahead > 0 && behind === 0) onPush()
            else onSync()
          }}
        >
          {behind > 0 ? (
            <span className="inline-flex items-center gap-0.5">
              <ArrowDown className="size-2.5" aria-hidden />
              {behind}
            </span>
          ) : null}
          {ahead > 0 ? (
            <span className="inline-flex items-center gap-0.5">
              <ArrowUp className="size-2.5" aria-hidden />
              {ahead}
            </span>
          ) : null}
        </Button>
      ) : null}

      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-7"
        title={viewAsTree ? t('ui.viewAsList') : t('ui.viewAsTree')}
        aria-label={viewAsTree ? t('ui.viewAsList') : t('ui.viewAsTree')}
        aria-pressed={viewAsTree}
        onClick={onToggleViewMode}
      >
        {viewAsTree ? (
          <List className="size-3.5" aria-hidden />
        ) : (
          <ListTree className="size-3.5" aria-hidden />
        )}
      </Button>

      {viewAsTree && treeExpandState != null && onToggleTreeExpand ? (
        <ScmTreeExpandToggle state={treeExpandState} onToggle={onToggleTreeExpand} />
      ) : null}

      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-7"
        disabled={busy}
        title={t('ui.refresh')}
        aria-label={t('ui.refreshScm')}
        onClick={onRefresh}
      >
        <RefreshCw className={cn('size-3.5', busy && 'animate-spin')} aria-hidden />
      </Button>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-7"
            title={t('ui.moreActions')}
            aria-label={t('ui.moreScm')}
          >
            <MoreHorizontal className="size-3.5" aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem onClick={onToggleViewMode}>
            {viewAsTree ? (
              <>
                <List className="size-3.5" aria-hidden /> {t('ui.viewAsList')}
              </>
            ) : (
              <>
                <ListTree className="size-3.5" aria-hidden /> {t('ui.viewAsTree')}
              </>
            )}
          </DropdownMenuItem>
          {viewAsTree && treeExpandState != null && onToggleTreeExpand ? (
            <DropdownMenuItem onClick={onToggleTreeExpand}>
              {treeExpandState === 'collapsed'
                ? t('ui.expandAllFolders')
                : t('ui.collapseAllFolders')}
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={onFetch}>
            <CloudDownload className="size-3.5" aria-hidden /> {t('ui.fetch')}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onPull}>
            <ArrowDownUp className="size-3.5" aria-hidden /> {t('ui.pull')}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onPush}>
            <CloudUpload className="size-3.5" aria-hidden /> {t('ui.push')}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onSync}>
            <ArrowDownUp className="size-3.5" aria-hidden /> {t('ui.sync')}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={onStash}>{t('ui.stash')}</DropdownMenuItem>
          <DropdownMenuItem onClick={onPopStash}>{t('ui.popStash')}</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={onCreateBranch}>
            <FilePlus2 className="size-3.5" aria-hidden /> {t('ui.createBranch')}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onShowHistory}>
            <History className="size-3.5" aria-hidden /> {t('ui.showHistory')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

export function ScmCreateBranchRow({
  value,
  busy,
  onChange,
  onCreate,
  onCancel,
}: {
  value: string
  busy: boolean
  onChange: (value: string) => void
  onCreate: () => void
  onCancel: () => void
}) {
  const t = useGitT()
  return (
    <div className="border-border bg-muted/15 flex shrink-0 items-center gap-1.5 border-b p-2">
      <Input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={t('ui.newBranch')}
        aria-label={t('ui.newBranch')}
        className="h-8 text-xs"
        onKeyDown={(event) => {
          if (event.key === 'Enter' && value.trim()) onCreate()
          if (event.key === 'Escape') onCancel()
        }}
      />
      <Button
        type="button"
        size="sm"
        className="h-8"
        disabled={!value.trim() || busy}
        onClick={onCreate}
      >
        {t('ui.create')}
      </Button>
      <Button type="button" size="sm" variant="ghost" className="h-8" onClick={onCancel}>
        {t('ui.cancel')}
      </Button>
    </div>
  )
}
