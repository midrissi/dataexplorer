import { cn } from '@4d/ui'
import { Code2 } from 'lucide-react'
import { useIdeTranslation } from '../i18n/provider'

/**
 * Full-window splash while the extension host starts or a project session restores.
 */
export function IdeSplashScreen({
  messageKey = 'splash.restoring',
}: {
  messageKey?: 'splash.starting' | 'splash.restoring'
}) {
  const { t } = useIdeTranslation()

  return (
    <div
      className="relative flex h-screen flex-col items-center justify-center overflow-hidden bg-background px-6 text-foreground"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div
        className="pointer-events-none absolute -top-32 left-1/2 size-[36rem] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute right-[-10%] bottom-[-10%] size-80 rounded-full bg-muted-foreground/5 blur-3xl"
        aria-hidden
      />

      <div className="relative flex flex-col items-center gap-5">
        <div
          className={cn(
            'flex size-16 items-center justify-center rounded-2xl',
            'border border-primary/25 bg-primary/5 text-primary shadow-sm'
          )}
        >
          <Code2 className="size-7 animate-pulse" aria-hidden />
        </div>
        <div className="flex flex-col items-center gap-2">
          <p className="font-semibold text-lg tracking-tight">{t('app.title')}</p>
          <p className="text-muted-foreground text-sm">{t(messageKey)}</p>
        </div>
        <div
          className="h-1 w-32 overflow-hidden rounded-full bg-muted"
          aria-hidden
        >
          <div className="h-full w-1/2 animate-[splash-indeterminate_1.2s_ease-in-out_infinite] rounded-full bg-primary/70" />
        </div>
      </div>

      <style>{`
        @keyframes splash-indeterminate {
          0% { transform: translateX(-100%); }
          50% { transform: translateX(100%); }
          100% { transform: translateX(200%); }
        }
      `}</style>
    </div>
  )
}
