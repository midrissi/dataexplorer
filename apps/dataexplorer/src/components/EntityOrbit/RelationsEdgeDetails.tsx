import type { RelationsEdge, RelationsNode } from '@4d/entity-orbit'
import { Button, cn } from '@4d/ui'
import { Link2, Unlink } from 'lucide-react'
import { useTranslation } from '~/i18n'

type RelationsEdgeDetailsProps = {
  edge: RelationsEdge
  source: RelationsNode | null
  target: RelationsNode | null
  readonlyMode: boolean
  onUnlink: () => void
  className?: string
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1">
      <div className="font-medium text-[10px] text-muted-foreground uppercase tracking-wide">
        {label}
      </div>
      <div className="truncate text-foreground text-sm">{value || '—'}</div>
    </div>
  )
}

export function RelationsEdgeDetails({
  edge,
  source,
  target,
  readonlyMode,
  onUnlink,
  className,
}: RelationsEdgeDetailsProps) {
  const { t } = useTranslation()
  const sourceLabel = source
    ? `${source.dataclassName}${source.entityKey ? ` · ${source.entityKey}` : ''}`
    : '—'
  const targetLabel = target
    ? target.kind === 'nullRelation'
      ? t('entityOrbit.emptyEntity')
      : `${target.dataclassName}${target.entityKey ? ` · ${target.entityKey}` : ''}`
    : '—'

  return (
    <div
      className={cn('flex h-full min-h-0 flex-col', className)}
      data-testid="relations-edge-details"
    >
      <div className="flex items-center gap-2 border-b px-4 py-3">
        <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Link2 className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <div className="truncate font-semibold text-sm">{edge.relation}</div>
          <div className="text-muted-foreground text-xs">
            {t('entityOrbit.edgeDetailsSubtitle')}
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-4 overflow-auto p-4">
        <Field label={t('entityOrbit.edgeRelation')} value={edge.relation} />
        <Field label={t('entityOrbit.edgeForeignKey')} value={edge.foreignKey ?? '—'} />
        <Field label={t('entityOrbit.edgeSource')} value={sourceLabel} />
        <Field label={t('entityOrbit.edgeTarget')} value={targetLabel} />
      </div>

      {!readonlyMode && edge.foreignKey ? (
        <div className="border-t p-4">
          <Button
            type="button"
            variant="destructive"
            className="w-full gap-2"
            onClick={onUnlink}
            data-testid="relations-edge-unlink"
          >
            <Unlink className="size-3.5" aria-hidden />
            {t('entityOrbit.unlink')}
          </Button>
        </div>
      ) : null}
    </div>
  )
}
