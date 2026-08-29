import { Loader2 } from 'lucide-react'
import { createPortal } from 'react-dom'
import { t } from './messages'

/** Full-window overlay while a locale change is pending (matches Data Explorer). */
export function LanguageSwitchOverlay() {
  const title = t('appearance.switchingTitle')
  return createPortal(
    <output
      className="fade-in fixed inset-0 z-100 flex animate-in flex-col items-center justify-center gap-4 bg-background/95 backdrop-blur-sm duration-300"
      aria-live="polite"
      aria-label={title}
    >
      <Loader2 className="h-10 w-10 animate-spin text-primary" aria-hidden />
      <div className="flex flex-col items-center gap-1 text-center">
        <p className="font-medium text-foreground text-lg">{title}</p>
        <p className="text-muted-foreground text-sm">{t('appearance.switchingPreparing')}</p>
      </div>
    </output>,
    document.body
  )
}
