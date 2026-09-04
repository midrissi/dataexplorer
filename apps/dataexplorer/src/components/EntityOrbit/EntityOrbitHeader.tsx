import { Button } from '@4d/ui'
import { Orbit, RefreshCw } from 'lucide-react'
import { useTranslation } from '~/i18n'
import { EntityOrbitKindFilters } from './EntityOrbitKindFilters'

type EntityOrbitHeaderProps = {
  dataclassName: string
  entityKey: string
  entityCount: number
  selectionCount: number
  showEntity: boolean
  showSelection: boolean
  onShowEntityChange: (show: boolean) => void
  onShowSelectionChange: (show: boolean) => void
  loading: boolean
  onReload: () => void
}

export function EntityOrbitHeader({
  dataclassName,
  entityKey,
  entityCount,
  selectionCount,
  showEntity,
  showSelection,
  onShowEntityChange,
  onShowSelectionChange,
  loading,
  onReload,
}: EntityOrbitHeaderProps) {
  const { t } = useTranslation()

  return (
    <header className="flex shrink-0 items-center gap-3 border-b px-3 py-2">
      <div
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground"
        aria-hidden
      >
        <Orbit className="h-3.5 w-3.5" />
      </div>
      <div className="min-w-0 flex-1">
        <h1 className="truncate font-medium text-sm">{t('tabs.entityOrbit')}</h1>
        <p className="truncate text-[11px] text-muted-foreground">
          {t('entityOrbit.centerKey', { dataclass: dataclassName, key: entityKey })}
        </p>
      </div>
      <EntityOrbitKindFilters
        showEntity={showEntity}
        showSelection={showSelection}
        entityCount={entityCount}
        selectionCount={selectionCount}
        onShowEntityChange={onShowEntityChange}
        onShowSelectionChange={onShowSelectionChange}
      />
      <Button
        variant="ghost"
        size="sm"
        className="h-7 gap-1 px-2 text-xs"
        onClick={onReload}
        disabled={loading}
      >
        <RefreshCw className={loading ? 'h-3 w-3 animate-spin' : 'h-3 w-3'} aria-hidden />
        {t('entityOrbit.reload')}
      </Button>
    </header>
  )
}
