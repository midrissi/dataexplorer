import { Radio, Terminal } from 'lucide-react'
import { useIdeTranslation } from '../i18n/provider'

export function OutputEmptyState() {
  const { t } = useIdeTranslation()

  return (
    <div className="relative flex h-full min-h-32 items-center justify-center overflow-hidden px-4">
      <div className="relative flex max-w-sm flex-col items-center text-center">
        <div className="relative mb-3">
          <div className="border-border/60 bg-muted/40 flex size-12 items-center justify-center rounded-2xl border shadow-sm">
            <Terminal className="text-muted-foreground size-5" aria-hidden />
          </div>
          <span className="border-background bg-background absolute -right-1 -bottom-1 flex size-5 items-center justify-center rounded-full border shadow-sm">
            <Radio className="size-3 text-cyan-500" aria-hidden />
          </span>
        </div>
        <p className="text-sm font-medium">{t('output.emptyTitle')}</p>
        <p className="text-muted-foreground mt-1 text-xs leading-relaxed">{t('output.empty')}</p>
      </div>
    </div>
  )
}
