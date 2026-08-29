import {
  Badge,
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
  Check,
  ChevronDown,
  CloudDownload,
  CloudUpload,
  FilePlus2,
  GitBranch,
  History,
  MoreHorizontal,
  RefreshCw,
} from 'lucide-react'
import type { GitBranchInfo } from './git-types'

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
        {(ahead > 0 || behind > 0) && (
          <span className="ml-auto flex shrink-0 items-center gap-1">
            {behind > 0 ? (
              <Badge
                variant="muted"
                className="gap-0.5 px-1 py-0 font-mono text-[10px] tabular-nums"
              >
                <ArrowDown className="size-2.5" aria-hidden />
                {behind}
              </Badge>
            ) : null}
            {ahead > 0 ? (
              <Badge
                variant="muted"
                className="gap-0.5 px-1 py-0 font-mono text-[10px] tabular-nums"
              >
                <ArrowUp className="size-2.5" aria-hidden />
                {ahead}
              </Badge>
            ) : null}
          </span>
        )}
        <ChevronDown className="size-3 shrink-0 text-muted-foreground" aria-hidden />
      </button>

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
          <DropdownMenuItem onClick={onSync}>Sync</DropdownMenuItem>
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

export function ScmBranchPicker({
  branches,
  busy,
  onCheckout,
  onClose,
}: {
  branches: GitBranchInfo[]
  busy: boolean
  onCheckout: (name: string) => void
  onClose: () => void
}) {
  const local = branches.filter((branch) => !branch.remote)
  const remotes = branches.filter((branch) => branch.remote)

  return (
    <div className="max-h-48 shrink-0 overflow-auto border-border border-b bg-muted/25 p-1.5">
      <div className="mb-1 flex items-center justify-between px-1.5">
        <span className="font-semibold text-[10px] text-muted-foreground uppercase tracking-wider">
          Local
        </span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-5 px-1 text-[10px]"
          onClick={onClose}
        >
          Close
        </Button>
      </div>
      {local.map((branch) => (
        <button
          key={branch.name}
          type="button"
          disabled={busy}
          className={cn(
            'flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-[11px]',
            'outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring',
            branch.current && 'bg-primary/10 font-medium text-primary'
          )}
          onClick={() => onCheckout(branch.name)}
        >
          {branch.current ? (
            <Check className="size-3 shrink-0" aria-hidden />
          ) : (
            <span className="size-3 shrink-0" aria-hidden />
          )}
          <span className="truncate">{branch.name}</span>
        </button>
      ))}
      {remotes.length > 0 ? (
        <>
          <div className="mt-2 mb-1 px-1.5 font-semibold text-[10px] text-muted-foreground uppercase tracking-wider">
            Remotes
          </div>
          {remotes.slice(0, 40).map((branch) => (
            <button
              key={branch.name}
              type="button"
              disabled={busy}
              className={cn(
                'flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-[11px]',
                'outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring'
              )}
              onClick={() => onCheckout(branch.name)}
            >
              <span className="size-3 shrink-0" aria-hidden />
              <span className="truncate">{branch.name}</span>
            </button>
          ))}
        </>
      ) : null}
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
