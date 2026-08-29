import { cn } from '@4d/ui'
import type { CSSProperties } from 'react'
import type { IdeLocale } from '../i18n/messages'

function svgDataUri(svg: string): string {
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}

/** CSS backgrounds — avoid nested `<svg>` (DropdownMenuItem forces `[&_svg]:size-3.5`). */
const FLAG_STYLE: Record<IdeLocale, CSSProperties> = {
  en: {
    backgroundImage: svgDataUri(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 40"><rect width="60" height="40" fill="#012169"/><path d="M0 0 L60 40 M60 0 L0 40" stroke="#fff" stroke-width="8"/><path d="M0 0 L60 40 M60 0 L0 40" stroke="#C8102E" stroke-width="5"/><path d="M30 0 V40 M0 20 H60" stroke="#fff" stroke-width="13"/><path d="M30 0 V40 M0 20 H60" stroke="#C8102E" stroke-width="8"/></svg>`
    ),
  },
  fr: {
    backgroundImage:
      'linear-gradient(to right, #002395 0 33.33%, #fff 33.33% 66.66%, #ED2939 66.66% 100%)',
  },
  nl: {
    backgroundImage:
      'linear-gradient(to bottom, #AE1C28 0 33.33%, #fff 33.33% 66.66%, #21468B 66.66% 100%)',
  },
  de: {
    backgroundImage:
      'linear-gradient(to bottom, #000 0 33.33%, #D00 33.33% 66.66%, #FFCE00 66.66% 100%)',
  },
  es: {
    backgroundImage: 'linear-gradient(to bottom, #AA151B 0 25%, #F1BF00 25% 75%, #AA151B 75% 100%)',
  },
  it: {
    backgroundImage:
      'linear-gradient(to right, #009246 0 33.33%, #fff 33.33% 66.66%, #CE2B37 66.66% 100%)',
  },
}

export function LocaleFlag({ locale, className }: { locale: IdeLocale; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-block h-2.5 w-3.5 shrink-0 rounded-[1px] bg-center bg-cover',
        'shadow-[inset_0_0_0_1px_rgba(0,0,0,0.18)]',
        className
      )}
      style={FLAG_STYLE[locale]}
    />
  )
}
