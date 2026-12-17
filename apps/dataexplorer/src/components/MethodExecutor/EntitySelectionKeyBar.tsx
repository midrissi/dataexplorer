import { ClickToCopy, cn } from '@4d/ui'
import { KeyRound } from 'lucide-react'
import { useTranslation } from '~/i18n'
import { isMobileShell } from '~/lib/platform'

export function EntitySelectionKeyBar({ entitySetId }: { entitySetId: string }) {
  const { t } = useTranslation()
  const mobile = isMobileShell()
  return (
    <div className="bg-muted/20 flex shrink-0 flex-wrap items-center gap-2 rounded-md border px-2.5 py-1.5">
      <span className="text-muted-foreground text-[11px]">{t('methodExecutor.selectionKey')}</span>
      <ClickToCopy
        value={entitySetId}
        tooltipLabel={t('common.clickToCopy')}
        tooltipCopiedLabel={t('common.copied')}
        className={cn(
          'bg-background text-foreground hover:bg-accent inline-flex max-w-full min-w-0 items-center gap-1.5 rounded border font-mono',
          mobile ? 'min-h-9 px-2 py-1.5 text-xs' : 'px-2 py-0.5 text-xs'
        )}
      >
        <KeyRound className="text-muted-foreground h-3 w-3 shrink-0" aria-hidden />
        <span className="min-w-0 truncate">{entitySetId}</span>
      </ClickToCopy>
    </div>
  )
}
