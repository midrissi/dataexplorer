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
    <div className="border-border bg-muted/15 flex shrink-0 items-center gap-1.5 border-b px-2 py-1.5">
      <p className="text-foreground min-w-0 flex-1 truncate text-[11px] font-semibold">{title}</p>
      <p className="text-muted-foreground min-w-0 truncate font-mono text-[10px] tabular-nums">
        {hash ? <span className="text-foreground/80">{hash}</span> : null}
        {hash && gitRef ? <span className="text-border px-1">·</span> : null}
        {gitRef ? <span>{gitRef}</span> : null}
      </p>
      <GitMerge className="text-muted-foreground size-3.5 shrink-0" aria-hidden />
    </div>
  )
}
