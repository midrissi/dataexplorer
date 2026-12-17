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
    <div className="bg-background text-foreground relative flex h-screen flex-col items-center justify-center overflow-hidden px-6">
      <div
        className="bg-primary/10 pointer-events-none absolute -top-32 left-1/2 size-[36rem] -translate-x-1/2 rounded-full blur-3xl"
        aria-hidden
      />
      <div
        className="bg-muted-foreground/5 pointer-events-none absolute right-[-10%] bottom-[-10%] size-80 rounded-full blur-3xl"
        aria-hidden
      />
      <div
        className="via-border pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent to-transparent"
        aria-hidden
      />

      <div className="fade-in-0 slide-in-from-bottom-2 animate-in relative flex w-full max-w-lg flex-col items-center duration-300">
        <div
          className={cn(
            'mb-6 flex size-16 items-center justify-center rounded-2xl',
            'border-primary/25 bg-primary/5 text-primary border shadow-sm'
          )}
        >
          <Code2 className="size-7" aria-hidden />
        </div>

        <h1 className="text-center text-3xl font-semibold tracking-tight">{t('app.title')}</h1>
        <p className="text-muted-foreground mt-2 max-w-sm text-center text-sm leading-relaxed">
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
