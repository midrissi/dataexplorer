import { de } from './locales/de'
import { en } from './locales/en'
import { es } from './locales/es'
import { fr } from './locales/fr'
import { it } from './locales/it'
import { nl } from './locales/nl'

export type IdeLocale = 'en' | 'fr' | 'nl' | 'de' | 'es' | 'it'

export const IDE_LOCALES: IdeLocale[] = ['en', 'fr', 'nl', 'de', 'es', 'it']

type Messages = Record<string, string>

const catalogs: Record<IdeLocale, Messages> = { en, fr, nl, de, es, it }

let currentLocale: IdeLocale = 'en'

export function setIdeLocale(locale: IdeLocale): void {
  currentLocale = locale
}

export function getIdeLocale(): IdeLocale {
  return currentLocale
}

export function t(key: string, params?: Record<string, string>): string {
  const message = catalogs[currentLocale][key] ?? catalogs.en[key] ?? key
  if (!params) return message
  return Object.entries(params).reduce(
    (acc, [name, value]) => acc.replace(`{${name}}`, value),
    message
  )
}

/** Use `fallback` when `key` is not in the English catalog (unknown extensions). */
export function translateOr(
  key: string,
  fallback: string,
  params?: Record<string, string>
): string {
  const resolved = t(key, params)
  return resolved === key ? fallback : resolved
}
