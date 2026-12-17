import { cn, Skeleton } from '@4d/ui'
import type { PreviewFact } from '~/lib/trusted-folders'

export function TrustedFolderPreviewFacts({ facts }: { facts: readonly PreviewFact[] }) {
  if (facts.length === 0) return null

  return (
    <dl className="border-border/70 bg-muted/15 overflow-hidden rounded-md border">
      {facts.map((fact, index) => (
        <div
          key={fact.id}
          className={cn('px-2 py-1.5', index > 0 && 'border-border/60 border-t')}
          aria-busy={fact.pending || undefined}
        >
          <dt className="text-muted-foreground text-[10px]">{fact.label}</dt>
          <dd className="flex min-h-5 items-center text-[12px] leading-5 font-medium tabular-nums">
            {fact.pending ? (
              <Skeleton className="h-3 w-24" aria-hidden />
            ) : (
              <span className="min-w-0 wrap-break-word" title={fact.value}>
                {fact.value}
              </span>
            )}
          </dd>
        </div>
      ))}
    </dl>
  )
}
