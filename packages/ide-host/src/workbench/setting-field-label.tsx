import {
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Label,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@4d/ui'
import { CircleAlert, Info } from 'lucide-react'
import { useIdeTranslation } from '../i18n/provider'

export type SettingLayerHint = 'inherited' | 'overriddenByProject' | null

interface SettingFieldLabelProps {
  fieldId: string
  title: string
  /** Current scope has its own override (can reset). */
  hasOverride: boolean
  /** Informational status for the info icon. */
  hint: SettingLayerHint
  onReset: () => void
  /** Move value to the parent layer (project → user). */
  onMoveToParent?: () => void
  canMoveToParent?: boolean
  /** When true, mute title color (inherited value). */
  muted?: boolean
  className?: string
}

export function SettingFieldLabel({
  fieldId,
  title,
  hasOverride,
  hint,
  onReset,
  onMoveToParent,
  canMoveToParent = false,
  muted,
  className,
}: SettingFieldLabelProps) {
  const { t } = useIdeTranslation()

  const hintText =
    hint === 'inherited'
      ? t('settings.hint.inherited')
      : hint === 'overriddenByProject'
        ? t('settings.hint.overriddenByProject')
        : null

  return (
    <div className="flex min-w-0 items-center gap-1">
      <Label
        htmlFor={fieldId}
        className={cn(
          'font-medium text-[11px] leading-normal',
          muted && 'text-muted-foreground',
          className
        )}
      >
        {title}
      </Label>
      {hasOverride ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="inline-flex size-3.5 shrink-0 items-center justify-center rounded-sm text-warning hover:bg-warning/10"
              aria-label={t('settings.hint.overrideActions')}
            >
              <CircleAlert className="size-3" aria-hidden />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="min-w-[10rem]">
            <DropdownMenuItem
              onClick={() => {
                onReset()
              }}
            >
              {t('settings.hint.reset')}
            </DropdownMenuItem>
            {canMoveToParent && onMoveToParent ? (
              <DropdownMenuItem
                onClick={() => {
                  onMoveToParent()
                }}
              >
                {t('settings.hint.moveToParent')}
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : hintText ? (
        <TooltipProvider delayDuration={300}>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                className="inline-flex size-3.5 shrink-0 items-center justify-center rounded-sm text-muted-foreground hover:text-foreground"
                aria-label={hintText}
              >
                <Info className="size-3" aria-hidden />
              </button>
            </TooltipTrigger>
            <TooltipContent side="top" className="max-w-xs text-xs">
              {hintText}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      ) : null}
    </div>
  )
}
