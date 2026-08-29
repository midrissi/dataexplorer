import { cn } from '@4d/ui'
import { Code2 } from 'lucide-react'
import { useIdeTranslation } from '../i18n/provider'
import { AppearanceControls } from './appearance-controls'
import { OpenProjectMenu } from './open-project-menu'

/**
 * Full-window landing when no 4D project is open.
 */
export function AppWelcomeScreen({
  onBrowse,
  onOpenPath,
}: {
  onBrowse: () => void
  onOpenPath: (path: string) => void
}) {
  const { t } = useIdeTranslation()

  return (
    <div className="relative flex h-screen flex-col items-center justify-center overflow-hidden bg-background px-6 text-foreground">
      <div
        className="pointer-events-none absolute -top-32 left-1/2 size-[36rem] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute right-[-10%] bottom-[-10%] size-80 rounded-full bg-muted-foreground/5 blur-3xl"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-border to-transparent"
        aria-hidden
      />

      <div className="fade-in-0 slide-in-from-bottom-2 relative flex w-full max-w-lg animate-in flex-col items-center duration-300">
        <div
          className={cn(
            'mb-6 flex size-16 items-center justify-center rounded-2xl',
            'border border-primary/25 bg-primary/5 text-primary shadow-sm'
          )}
        >
          <Code2 className="size-7" aria-hidden />
        </div>

        <h1 className="text-center font-semibold text-3xl tracking-tight">{t('app.title')}</h1>
        <p className="mt-2 max-w-sm text-center text-muted-foreground text-sm leading-relaxed">
          {t('welcome.appSubtitle')}
        </p>

        <div className="mt-8 w-full">
          <OpenProjectMenu variant="welcome" onBrowse={onBrowse} onOpenPath={onOpenPath} />
        </div>

        <AppearanceControls className="mt-8" />
      </div>
    </div>
  )
}
