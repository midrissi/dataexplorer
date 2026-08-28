import { Radio, Terminal } from 'lucide-react'
import { useIdeTranslation } from '../i18n/provider'

export function OutputEmptyState() {
  const { t } = useIdeTranslation()

  return (
    <div className="relative flex h-full min-h-32 items-center justify-center overflow-hidden px-4">
      <div className="relative flex max-w-sm flex-col items-center text-center">
        <div className="relative mb-3">
          <div className="flex size-12 items-center justify-center rounded-2xl border border-border/60 bg-muted/40 shadow-sm">
            <Terminal className="size-5 text-muted-foreground" aria-hidden />
          </div>
          <span className="absolute -right-1 -bottom-1 flex size-5 items-center justify-center rounded-full border border-background bg-background shadow-sm">
            <Radio className="size-3 text-cyan-500" aria-hidden />
          </span>
        </div>
        <p className="text-sm font-medium">{t('output.emptyTitle')}</p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{t('output.empty')}</p>
      </div>
    </div>
  )
}
