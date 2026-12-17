import { Button, Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@4d/ui'
import { GitBranch } from 'lucide-react'
import { useTranslation } from '~/i18n'
import { isMobileShell } from '~/lib/platform'
import { useTabsStore } from '~/store/tabs'

type OpenInRelationsButtonProps = {
  dataclassName: string
  entityKey: string
  /** When true, show the translated label next to the icon. */
  showLabel?: boolean
  className?: string
  size?: 'xs' | 'icon' | 'sm'
  disabled?: boolean
}

/**
 * Opens the Relations graph focused on a record. No-op on mobile (same as orbit).
 */
export function OpenInRelationsButton({
  dataclassName,
  entityKey,
  showLabel = false,
  className,
  size = 'icon',
  disabled,
}: OpenInRelationsButtonProps) {
  const { t } = useTranslation()
  const openRelationsView = useTabsStore((s) => s.openRelationsView)

  if (isMobileShell()) return null
  if (!dataclassName || !entityKey) return null

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size={size === 'icon' ? 'icon' : size}
            className={
              className ??
              (size === 'icon'
                ? 'text-muted-foreground h-6 w-6'
                : 'text-muted-foreground h-6 gap-1 px-1.5')
            }
            disabled={disabled}
            aria-label={t('entity.showInOrbit')}
            onClick={(e) => {
              e.stopPropagation()
              openRelationsView({
                dataclassName,
                entityKey: String(entityKey),
              })
            }}
          >
            <GitBranch className="h-3.5 w-3.5" />
            {showLabel ? <span className="text-xs">{t('entity.showInOrbit')}</span> : null}
          </Button>
        </TooltipTrigger>
        <TooltipContent>{t('entity.showRecordInOrbit')}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
