import type { ViewPaneProps } from '@4d/ide-extension-api'
import { useExtensionTranslation } from '@4d/ide-host'
import { Bug } from 'lucide-react'

/** Placeholder panel until the 4D debugger UI ships. */
export function DebugPanel(_props: ViewPaneProps) {
  const t = useExtensionTranslation('4d.method')

  return (
    <div className="relative flex h-full min-h-0 items-center justify-center overflow-hidden px-4 py-8">
      <div
        className="fade-in-0 zoom-in-95 flex max-w-[16rem] animate-in flex-col items-center text-center duration-200"
        role="status"
      >
        <div className="mb-3 flex size-12 items-center justify-center rounded-2xl border border-border/60 bg-muted/40 text-muted-foreground shadow-sm">
          <Bug className="size-5" aria-hidden />
        </div>
        <p className="font-medium text-foreground text-sm">{t('debug.comingSoon')}</p>
        <p className="mt-1 text-[11px] text-muted-foreground leading-relaxed">
          {t('debug.comingSoonHint')}
        </p>
      </div>
    </div>
  )
}
