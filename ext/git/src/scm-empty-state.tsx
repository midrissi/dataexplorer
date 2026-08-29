import { Button } from '@4d/ui'
import { FolderGit2, GitBranchPlus } from 'lucide-react'

export function ScmNoRepoState({
  error,
  busy,
  onInit,
}: {
  error: string | null
  busy: boolean
  onInit: () => void
}) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 px-4 text-center">
      <div className="flex size-12 items-center justify-center rounded-2xl border border-border bg-muted/40 text-muted-foreground">
        <FolderGit2 className="size-5" aria-hidden />
      </div>
      <div className="space-y-1.5">
        <p className="font-medium text-sm">No Git repository</p>
        <p className="max-w-[16rem] text-[11px] text-muted-foreground leading-relaxed">
          {error ?? 'Initialize a repository in this project to track changes.'}
        </p>
      </div>
      <Button type="button" size="sm" className="gap-1.5" disabled={busy} onClick={onInit}>
        <GitBranchPlus className="size-3.5" aria-hidden />
        Initialize Repository
      </Button>
    </div>
  )
}

export function ScmCleanState() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-4 py-10 text-center">
      <div className="flex size-10 items-center justify-center rounded-full bg-success/10 text-success">
        <span className="font-semibold text-sm" aria-hidden>
          ✓
        </span>
      </div>
      <div className="space-y-1">
        <p className="font-medium text-xs">Working tree clean</p>
        <p className="text-[11px] text-muted-foreground">No staged or unstaged changes</p>
      </div>
    </div>
  )
}
