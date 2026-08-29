import { Button, ScrollArea, cn } from '@4d/ui'
import {
  Cherry,
  Copy,
  FileDiff,
  GitCommitHorizontal,
  RotateCcw,
  Undo2,
} from 'lucide-react'
import { splitRepoPath } from './scm-change-meta'
import type { GitCommitEntry } from './git-types'
import { formatCommitWhen } from './history-graph'

export function HistoryDetailPane({
  commit,
  files,
  busy,
  onCheckout,
  onCherryPick,
  onRevert,
  onCopySha,
  onOpenFile,
}: {
  commit: GitCommitEntry | null
  files: string[]
  busy: boolean
  onCheckout: () => void
  onCherryPick: () => void
  onRevert: () => void
  onCopySha: () => void
  onOpenFile: (path: string) => void
}) {
  if (!commit) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
        <div className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <GitCommitHorizontal className="size-4" aria-hidden />
        </div>
        <p className="font-medium text-xs">Select a commit</p>
        <p className="max-w-[14rem] text-[11px] text-muted-foreground leading-relaxed">
          Browse the graph to inspect message, files, and actions.
        </p>
      </div>
    )
  }

  const when = formatCommitWhen(commit.date)
  const absolute = (() => {
    const time = Date.parse(commit.date)
    if (Number.isNaN(time)) return commit.date
    return new Date(time).toLocaleString()
  })()

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 space-y-3 border-border border-b bg-muted/10 p-3">
        <div className="space-y-1">
          <div className="flex items-start gap-2">
            <GitCommitHorizontal className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            <h2 className="min-w-0 font-semibold text-sm leading-snug">{commit.subject}</h2>
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 pl-6 text-[11px] text-muted-foreground">
            <span className="font-medium text-foreground/80">{commit.author}</span>
            <span aria-hidden>·</span>
            <span title={absolute}>{when}</span>
            <span aria-hidden>·</span>
            <button
              type="button"
              className="font-mono text-[10px] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              title="Copy full SHA"
              onClick={onCopySha}
            >
              {commit.shortHash}
            </button>
          </div>
        </div>

        {commit.body ? (
          <p className="whitespace-pre-wrap rounded-md border border-border/60 bg-background px-2.5 py-2 text-[11px] text-muted-foreground leading-relaxed">
            {commit.body}
          </p>
        ) : null}

        <div className="flex flex-wrap gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-8 gap-1.5 text-[11px]"
            disabled={busy}
            onClick={onCheckout}
          >
            <Undo2 className="size-3.5" aria-hidden />
            Checkout
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-8 gap-1.5 text-[11px]"
            disabled={busy}
            onClick={onCherryPick}
          >
            <Cherry className="size-3.5" aria-hidden />
            Cherry-pick
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-8 gap-1.5 text-[11px]"
            disabled={busy}
            onClick={onRevert}
          >
            <RotateCcw className="size-3.5" aria-hidden />
            Revert
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-8 gap-1.5 text-[11px]"
            onClick={onCopySha}
          >
            <Copy className="size-3.5" aria-hidden />
            Copy SHA
          </Button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex shrink-0 items-center justify-between px-3 py-1.5">
          <span className="font-semibold text-[10px] text-muted-foreground uppercase tracking-wider">
            Files
          </span>
          <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
            {files.length}
          </span>
        </div>
        <ScrollArea className="min-h-0 flex-1">
          <div className="space-y-0.5 px-1.5 pb-2">
            {files.length === 0 ? (
              <p className="px-2 py-4 text-center text-[11px] text-muted-foreground">
                No files in this commit
              </p>
            ) : (
              files.map((file) => {
                const { dir, name } = splitRepoPath(file)
                return (
                  <button
                    key={file}
                    type="button"
                    className={cn(
                      'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs',
                      'outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring'
                    )}
                    title={file}
                    onClick={() => onOpenFile(file)}
                  >
                    <FileDiff className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                    <span className="min-w-0 flex-1 truncate">
                      <span className="font-medium">{name}</span>
                      {dir ? (
                        <span className="ml-1.5 text-[10px] text-muted-foreground">{dir}</span>
                      ) : null}
                    </span>
                  </button>
                )
              })
            )}
          </div>
        </ScrollArea>
      </div>
    </div>
  )
}
