import type { ViewPaneProps } from '@4d/ide-extension-api'
import { useExtensionTranslation } from '@4d/ide-host'
import { Sparkles } from 'lucide-react'

/** Placeholder sidebar until the AI assistant chat ships. */
export function AiChatView(_props: ViewPaneProps) {
  const t = useExtensionTranslation('4d.ai')

  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      <div className="flex shrink-0 items-center border-border/70 border-b bg-muted/25 px-3 py-1.5">
        <p className="min-w-0 flex-1 truncate font-medium text-muted-foreground text-xs uppercase tracking-wide">
          {t('ui.title')}
        </p>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-4 py-8">
        <div
          className="fade-in-0 zoom-in-95 flex max-w-[16rem] animate-in flex-col items-center text-center duration-200"
          role="status"
        >
          <div className="mb-3 flex size-12 items-center justify-center rounded-2xl border border-border/60 bg-muted/40 text-muted-foreground shadow-sm">
            <Sparkles className="size-5" aria-hidden />
          </div>
          <p className="font-medium text-foreground text-sm">{t('ui.comingSoon')}</p>
          <p className="mt-1 text-[11px] text-muted-foreground leading-relaxed">
            {t('ui.comingSoonHint')}
          </p>
        </div>
      </div>
    </div>
  )
}
