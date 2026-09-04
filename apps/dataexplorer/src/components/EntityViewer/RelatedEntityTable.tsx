import { EntityDataGrid } from '~/components/EntityDataGrid'
import { useTranslation } from '~/i18n'
import { isMobileShell } from '~/lib/platform'
import type { Entity } from '~/store'
import { useTabsStore } from '~/store/tabs'

function entityRowKey(entity: Entity): string | null {
  if (entity.__KEY != null && String(entity.__KEY).length > 0) return String(entity.__KEY)
  if (entity.id != null && String(entity.id).length > 0) return String(entity.id)
  return null
}

export function RelatedEntityTable({
  items,
  sortColumn,
  sortOrder,
  onSortChange,
  relatedDataclass,
}: {
  items: Record<string, unknown>[]
  sortColumn: string | null
  sortOrder: 'asc' | 'desc'
  onSortChange: (column: string | null, order: 'asc' | 'desc') => void
  relatedDataclass?: string
}) {
  const { t } = useTranslation()
  const openRelationsView = useTabsStore((s) => s.openRelationsView)
  const canOpenRelations = Boolean(relatedDataclass) && !isMobileShell()

  if (items.length === 0) {
    return (
      <p className="py-1 text-muted-foreground text-sm italic">{t('entity.noRelatedEntities')}</p>
    )
  }

  return (
    <div className="h-80 overflow-hidden rounded-md border">
      <EntityDataGrid
        entities={items as Entity[]}
        showActions={canOpenRelations}
        onOpenRelations={
          canOpenRelations && relatedDataclass
            ? (entity) => {
                const key = entityRowKey(entity)
                if (!key) return
                openRelationsView({ dataclassName: relatedDataclass, entityKey: key })
              }
            : undefined
        }
        sortColumn={sortColumn}
        sortOrder={sortOrder}
        onSortChange={onSortChange}
      />
    </div>
  )
}
