import type { RelationsEdge, RelationsNode } from '@4d/entity-orbit'
import { MousePointerClick } from 'lucide-react'
import { EmptyPanel } from '~/components/EmptyPanel'
import { EntityDetailSkeleton } from '~/components/EntityLoadingSkeleton'
import { EntityViewer } from '~/components/EntityViewer'
import { useTranslation } from '~/i18n'
import { RelationsEdgeDetails } from './RelationsEdgeDetails'

type RelationsDetailsPanelProps = {
  width: number
  selectedNode: RelationsNode | null
  selectedEntity: Record<string, unknown> | null
  selectedEdge: RelationsEdge | null
  edgeSource: RelationsNode | null
  edgeTarget: RelationsNode | null
  loading: boolean
  readonlyMode: boolean
  onEntityChange?: (nodeId: string, entity: Record<string, unknown>) => void
  onEntityDeleted?: (nodeId: string, entityKey: string) => void
  onUnlinkEdge?: () => void
}

export function RelationsDetailsPanel({
  width,
  selectedNode,
  selectedEntity,
  selectedEdge,
  edgeSource,
  edgeTarget,
  loading,
  readonlyMode,
  onEntityChange,
  onEntityDeleted,
  onUnlinkEdge,
}: RelationsDetailsPanelProps) {
  const { t } = useTranslation()
  const canShowViewer =
    !selectedEdge &&
    selectedNode?.kind === 'entity' &&
    Boolean(selectedEntity) &&
    Boolean(selectedNode.dataclassName)

  return (
    <aside
      className="flex h-full min-h-0 shrink-0 flex-col border-l bg-background"
      style={{ width }}
      data-testid="relations-details-panel"
    >
      <div className="min-h-0 flex-1">
        {selectedEdge ? (
          <RelationsEdgeDetails
            edge={selectedEdge}
            source={edgeSource}
            target={edgeTarget}
            readonlyMode={readonlyMode}
            onUnlink={() => onUnlinkEdge?.()}
          />
        ) : canShowViewer && selectedEntity && selectedNode?.kind === 'entity' ? (
          <div className="h-full min-h-0 transition-opacity duration-200">
            <EntityViewer
              key={`${selectedNode.dataclassName}:${selectedNode.entityKey ?? ''}`}
              entity={selectedEntity}
              dataclassName={selectedNode.dataclassName}
              allowMutations
              onEntityChange={(entity) => onEntityChange?.(selectedNode.id, entity)}
              onEntityDeleted={(entityKey) => onEntityDeleted?.(selectedNode.id, entityKey)}
            />
          </div>
        ) : loading ? (
          <EntityDetailSkeleton />
        ) : (
          <EmptyPanel
            icon={MousePointerClick}
            title={t('entityOrbit.detailsEmpty')}
            description={t('entityOrbit.detailsEmptyHint')}
            badgeTone="muted"
            ghost="none"
            size="sm"
            className="h-full min-h-0 px-4"
          />
        )}
      </div>
    </aside>
  )
}
