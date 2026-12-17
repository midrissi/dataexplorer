import { Loader2 } from 'lucide-react'
import { createPortal } from 'react-dom'
import { t } from './messages'

/** Full-window overlay while a locale change is pending (matches Data Explorer). */
export function LanguageSwitchOverlay() {
  const title = t('appearance.switchingTitle')
  return createPortal(
    <output
      className="fade-in animate-in bg-background/95 fixed inset-0 z-100 flex flex-col items-center justify-center gap-4 backdrop-blur-sm duration-300"
      aria-live="polite"
      aria-label={title}
    >
      <Loader2 className="text-primary h-10 w-10 animate-spin" aria-hidden />
      <div className="flex flex-col items-center gap-1 text-center">
        <p className="text-foreground text-lg font-medium">{title}</p>
        <p className="text-muted-foreground text-sm">{t('appearance.switchingPreparing')}</p>
      </div>
    </output>,
    document.body
  )
}
