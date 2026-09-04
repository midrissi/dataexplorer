import {
  countOrbitKinds,
  EntityOrbitCanvas,
  type OrbitSelectTarget,
  orbitEntityStatus,
} from '@4d/entity-orbit'
import { Orbit } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { EmptyPanel } from '~/components/EmptyPanel'
import { useTranslation } from '~/i18n'
import { api } from '~/lib/api'
import { resolveOrbitEntitySetId } from '~/lib/extract-entity-set-id'
import { isDataclassTab, isEntityOrbitTab, useActiveTab, useTabsStore } from '~/store/tabs'
import { EntityOrbitEmpty } from './EntityOrbitEmpty'
import { EntityOrbitError } from './EntityOrbitError'
import { EntityOrbitHeader } from './EntityOrbitHeader'
import { EntityOrbitLoading } from './EntityOrbitLoading'
import { useEntityOrbit } from './use-entity-orbit'

export function EntityOrbitTabView() {
  const { t } = useTranslation()
  const activeTab = useActiveTab()
  const tabs = useTabsStore((state) => state.tabs)
  const orbitTab = activeTab && isEntityOrbitTab(activeTab) ? activeTab : null
  const openEntityOrbitTab = useTabsStore((state) => state.openEntityOrbitTab)
  const openEntityDetail = useTabsStore((state) => state.openEntityDetail)
  const openEntitySetTab = useTabsStore((state) => state.openEntitySetTab)
  const openTab = useTabsStore((state) => state.openTab)
  const [showEntity, setShowEntity] = useState(true)
  const [showSelection, setShowSelection] = useState(true)

  const { model, loading, error, reload } = useEntityOrbit(
    orbitTab?.dataclassName ?? null,
    orbitTab?.entityKey ?? null
  )

  const kinds = countOrbitKinds(model?.rings ?? [])
  const displayModel = useMemo(() => {
    if (!model) return null
    return {
      ...model,
      rings: model.rings.filter((ring) =>
        ring.kind === 'relatedEntity' ? showEntity : showSelection
      ),
    }
  }, [model, showEntity, showSelection])
  const hasSelection = tabs.some((tab) => isDataclassTab(tab) && Boolean(tab.selectedEntityId))

  const labels = useMemo(
    () => ({
      center: (dataclassName: string, entityKey: string, label: string) =>
        t('entityOrbit.centerAria', { dataclass: dataclassName, key: entityKey, label }),
      relatedEntity: (relation: string, dataclassName: string, entityKey: string | null) =>
        t('entityOrbit.relatedEntityAria', {
          relation,
          dataclass: dataclassName,
          status: orbitEntityStatus(entityKey, t('entityOrbit.emptyEntity')),
        }),
      relatedEntities: (relation: string, dataclassName: string, count: number) =>
        t('entityOrbit.relatedEntitiesAria', { relation, dataclass: dataclassName, count }),
      kindEntity: t('entityOrbit.kindEntity'),
      kindSelection: t('entityOrbit.kindSelection'),
      emptyEntity: t('entityOrbit.emptyEntity'),
    }),
    [t]
  )

  const handleSelect = useCallback(
    (target: OrbitSelectTarget) => {
      if (target.type === 'center' || target.type === 'relatedEntity') {
        openEntityDetail(target.dataclassName, target.entityKey)
        return
      }
      if (target.type === 'emptyRelation' || target.count <= 0) return
      const title = orbitTab
        ? `${orbitTab.dataclassName}[${orbitTab.entityKey}]/${target.relation}`
        : `${target.dataclassName}/${target.relation}`
      const openSet = (entitySetId: string) => {
        openEntitySetTab({
          dataclassName: target.dataclassName,
          entitySetId,
          customTitle: title,
          viewMode: 'table',
        })
      }
      const existingId = resolveOrbitEntitySetId(target.entitySetId)
      if (existingId) {
        openSet(existingId)
        return
      }
      if (!target.uri) {
        openTab(target.dataclassName)
        return
      }
      void api
        .fetchRelated(target.uri, { subEntitySet: true, top: 1, expand: target.relation })
        .then((raw) => {
          const fetchedId = resolveOrbitEntitySetId(raw.__ENTITYSET)
          if (fetchedId) {
            openSet(fetchedId)
            return
          }
          openTab(target.dataclassName)
        })
    },
    [openEntityDetail, openEntitySetTab, openTab, orbitTab]
  )

  if (!orbitTab?.dataclassName || !orbitTab.entityKey) {
    return (
      <div className="h-full min-h-0" data-testid="entity-orbit-empty">
        <EntityOrbitEmpty
          canUseSelection={hasSelection}
          onUseSelection={() => openEntityOrbitTab()}
        />
      </div>
    )
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-background" data-testid="entity-orbit">
      <EntityOrbitHeader
        dataclassName={orbitTab.dataclassName}
        entityKey={orbitTab.entityKey}
        entityCount={kinds.entity}
        selectionCount={kinds.selection}
        showEntity={showEntity}
        showSelection={showSelection}
        onShowEntityChange={setShowEntity}
        onShowSelectionChange={setShowSelection}
        loading={loading}
        onReload={reload}
      />
      <div className="min-h-0 flex-1">
        {error ? (
          <EntityOrbitError message={error} onRetry={reload} />
        ) : loading && !model ? (
          <EntityOrbitLoading />
        ) : model && displayModel && displayModel.rings.length === 0 && model.rings.length === 0 ? (
          <EmptyPanel
            icon={Orbit}
            title={t('entityOrbit.noRelationsTitle')}
            description={t('entityOrbit.noRelationsDescription')}
            ghost="none"
            size="md"
            className="h-full min-h-0"
          />
        ) : displayModel ? (
          <EntityOrbitCanvas model={displayModel} labels={labels} onSelect={handleSelect} />
        ) : null}
      </div>
    </div>
  )
}
