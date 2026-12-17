import { ExternalLink } from 'lucide-react'
import { useTranslation } from '~/i18n'

/** Official RxJS docs. Desktop/mobile intercept `<a target="_blank">` once via `bindExternalLinkClicks`. */
export function FlowRxjsDocsLink({ href }: { href: string }) {
  const { t } = useTranslation()
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-primary inline-flex items-center gap-1 text-[11px] underline-offset-2 hover:underline"
      onPointerDown={(e) => e.stopPropagation()}
    >
      {t('flows.rxjsDocs')}
      <ExternalLink className="h-3 w-3 shrink-0" aria-hidden />
    </a>
  )
}
