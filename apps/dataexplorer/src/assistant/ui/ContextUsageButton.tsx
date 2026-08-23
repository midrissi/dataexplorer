import { Button, Popover, PopoverContent, PopoverTrigger } from '@4d/ui'
import { formatTokenCount, type LlmSessionUsage } from '@4djs/assistant/core'
import { Gauge } from 'lucide-react'
import { useTranslation } from '~/i18n'

export function ContextUsageButton({
  usage,
  open,
  onOpenChange,
}: {
  usage: LlmSessionUsage | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { t } = useTranslation()
  const percent = usage?.currentTurn?.contextUsedPercent
  const total = usage?.session.totalTokens ?? 0
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          size="iconXs"
          variant="ghost"
          className="text-muted-foreground"
          aria-label={t('assistant.chat.usage')}
        >
          <Gauge className="h-3.5 w-3.5" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 p-3 text-xs">
        <p className="mb-1 font-medium text-foreground text-xs">{t('assistant.chat.usage')}</p>
        {usage && total > 0 ? (
          <ul className="space-y-0.5 text-muted-foreground">
            <li>
              {t('assistant.chat.usageContext', {
                percent: percent != null ? String(Math.round(percent)) : '—',
              })}
            </li>
            <li>{t('assistant.chat.usageTokens', { count: formatTokenCount(total) })}</li>
          </ul>
        ) : (
          <p className="text-muted-foreground">{t('assistant.chat.usageIdle')}</p>
        )}
      </PopoverContent>
    </Popover>
  )
}
