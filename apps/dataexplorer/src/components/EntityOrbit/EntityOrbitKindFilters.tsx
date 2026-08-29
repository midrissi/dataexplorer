import { Button, cn, Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@4d/ui'
import { useTranslation } from '~/i18n'

type EntityOrbitKindFiltersProps = {
  showEntity: boolean
  showSelection: boolean
  entityCount: number
  selectionCount: number
  onShowEntityChange: (show: boolean) => void
  onShowSelectionChange: (show: boolean) => void
}

export function EntityOrbitKindFilters({
  showEntity,
  showSelection,
  entityCount,
  selectionCount,
  onShowEntityChange,
  onShowSelectionChange,
}: EntityOrbitKindFiltersProps) {
  const { t } = useTranslation()

  return (
    <TooltipProvider delayDuration={300}>
      <fieldset className="m-0 flex shrink-0 items-center gap-1.5 border-0 p-0">
        <legend className="sr-only">{t('entityOrbit.filters')}</legend>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              size="sm"
              variant={showEntity ? 'secondary' : 'ghost'}
              aria-pressed={showEntity}
              className={cn(
                'h-7 rounded-md px-2 text-xs',
                !showEntity && 'text-muted-foreground'
              )}
              onClick={() => onShowEntityChange(!showEntity)}
            >
              {t('entityOrbit.entityCount', { count: entityCount })}
            </Button>
          </TooltipTrigger>
          <TooltipContent className="max-w-56 text-xs">{t('entityOrbit.filterEntityHint')}</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              size="sm"
              variant={showSelection ? 'secondary' : 'ghost'}
              aria-pressed={showSelection}
              className={cn(
                'h-7 rounded-md px-2 text-xs',
                !showSelection && 'text-muted-foreground'
              )}
              onClick={() => onShowSelectionChange(!showSelection)}
            >
              {t('entityOrbit.selectionCount', { count: selectionCount })}
            </Button>
          </TooltipTrigger>
          <TooltipContent className="max-w-56 text-xs">
            {t('entityOrbit.filterSelectionHint')}
          </TooltipContent>
        </Tooltip>
      </fieldset>
    </TooltipProvider>
  )
}
