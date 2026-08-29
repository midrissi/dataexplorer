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
  MoreHorizontal,
  RefreshCw,
} from 'lucide-react'

export function ScmBranchHeader({
  branchLabel,
  ahead,
  behind,
  busy,
  onRefresh,
  onToggleBranches,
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
  onRefresh: () => void
  onToggleBranches: () => void
  onFetch: () => void
  onPull: () => void
  onPush: () => void
  onSync: () => void
  onStash: () => void
  onPopStash: () => void
  onCreateBranch: () => void
  onShowHistory: () => void
}) {
  return (
    <div className="flex shrink-0 items-center gap-0.5 border-border border-b bg-muted/10 px-1.5 py-1.5">
      <button
        type="button"
        className={cn(
          'flex min-w-0 flex-1 items-center gap-1.5 rounded-md px-1.5 py-1 text-left text-xs',
          'outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring'
        )}
        onClick={onToggleBranches}
        title="Switch branch"
        aria-label={`Current branch ${branchLabel}. Switch branch`}
      >
        <GitBranch className="size-3.5 shrink-0 text-primary" aria-hidden />
        <span className="min-w-0 truncate font-semibold">{branchLabel}</span>
        <ChevronDown className="size-3 shrink-0 text-muted-foreground" aria-hidden />
      </button>

      {ahead > 0 || behind > 0 ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 gap-1 px-1.5 font-mono text-[10px] tabular-nums"
          disabled={busy}
          title={[
            behind > 0 ? `${behind} to pull` : null,
            ahead > 0 ? `${ahead} to push` : null,
            'Click to sync',
          ]
            .filter(Boolean)
            .join(' · ')}
          aria-label={`Sync changes. ${behind} behind, ${ahead} ahead`}
          onClick={onSync}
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
        disabled={busy}
        title="Refresh"
        aria-label="Refresh source control"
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
            title="More actions"
            aria-label="More source control actions"
          >
            <MoreHorizontal className="size-3.5" aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem onClick={onFetch}>
            <CloudDownload className="size-3.5" aria-hidden /> Fetch
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onPull}>
            <ArrowDownUp className="size-3.5" aria-hidden /> Pull
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onPush}>
            <CloudUpload className="size-3.5" aria-hidden /> Push
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onSync}>
            <ArrowDownUp className="size-3.5" aria-hidden /> Sync
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={onStash}>Stash</DropdownMenuItem>
          <DropdownMenuItem onClick={onPopStash}>Pop Stash</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={onCreateBranch}>
            <FilePlus2 className="size-3.5" aria-hidden /> Create Branch…
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onShowHistory}>
            <History className="size-3.5" aria-hidden /> Show History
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
  return (
    <div className="flex shrink-0 items-center gap-1.5 border-border border-b bg-muted/15 p-2">
      <Input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="New branch name"
        aria-label="New branch name"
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
        Create
      </Button>
      <Button type="button" size="sm" variant="ghost" className="h-8" onClick={onCancel}>
        Cancel
      </Button>
    </div>
  )
}
