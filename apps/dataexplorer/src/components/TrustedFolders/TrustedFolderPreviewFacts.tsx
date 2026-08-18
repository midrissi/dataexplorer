import { cn } from '@4d/ui'
import type { PreviewFact } from '~/lib/trusted-folders'

export function TrustedFolderPreviewFacts({ facts }: { facts: readonly PreviewFact[] }) {
  if (facts.length === 0) return null

  return (
    <dl className="overflow-hidden rounded-md border border-border/70 bg-muted/15">
      {facts.map((fact, index) => (
        <div key={fact.id} className={cn('px-2 py-1.5', index > 0 && 'border-border/60 border-t')}>
          <dt className="text-[10px] text-muted-foreground">{fact.label}</dt>
          <dd className="truncate font-medium text-[12px] tabular-nums" title={fact.value}>
            {fact.value}
          </dd>
        </div>
      ))}
    </dl>
  )
}
