import { GitMerge } from 'lucide-react'

export function MergeSideHeader({
  title,
  hash,
  gitRef,
}: {
  title: string
  hash?: string
  gitRef?: string
}) {
  return (
    <div className="flex shrink-0 items-center gap-1.5 border-border border-b bg-muted/15 px-2 py-1.5">
      <p className="min-w-0 flex-1 truncate font-semibold text-[11px] text-foreground">{title}</p>
      <p className="min-w-0 truncate font-mono text-[10px] text-muted-foreground tabular-nums">
        {hash ? <span className="text-foreground/80">{hash}</span> : null}
        {hash && gitRef ? <span className="px-1 text-border">·</span> : null}
        {gitRef ? <span>{gitRef}</span> : null}
      </p>
      <GitMerge className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
    </div>
  )
}
