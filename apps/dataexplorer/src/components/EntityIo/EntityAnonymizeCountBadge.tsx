import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@4d/ui'
import { useTranslation } from '~/i18n'
import type { AnonymizeCountParts } from './anonymize-dialog-helpers'

export function EntityAnonymizeCountBadge({ parts }: { parts: AnonymizeCountParts }) {
  const { t } = useTranslation()
  const unknown = t('entity.io.limitCountUnknown')
  const entitySetLabel = parts.entitySet == null ? unknown : String(parts.entitySet)
  const dataclassLabel = parts.dataclass == null ? unknown : String(parts.dataclass)

  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="cursor-help rounded-full border bg-background/80 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground tabular-nums">
            <span className="sr-only">
              {t('entity.io.limitCountAria', {
                limit: parts.limit,
                entitySet: entitySetLabel,
                dataclass: dataclassLabel,
              })}
            </span>
            <span aria-hidden>
              {t('entity.io.limitCount', {
                limit: parts.limit,
                entitySet: entitySetLabel,
                dataclass: dataclassLabel,
              })}
            </span>
          </span>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="max-w-xs text-xs">
          {t('entity.io.limitCountHelp')}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
