import type { ExtensionLocale, ExtensionMessageCatalog } from './contributions'

export const EXTENSION_LOCALES: ExtensionLocale[] = ['en', 'fr', 'nl', 'de', 'es', 'it']

export function isExtensionLocale(value: string): value is ExtensionLocale {
  return (EXTENSION_LOCALES as string[]).includes(value)
}

/**
 * Build a catalog from English strings plus optional per-locale overrides.
 * Each locale bag includes every English key so missing translations fall back in-place.
 */
export function defineExtensionMessages(
  en: Record<string, string>,
  localized?: Partial<Record<Exclude<ExtensionLocale, 'en'>, Partial<Record<string, string>>>>
): ExtensionMessageCatalog {
  const catalog: ExtensionMessageCatalog = { en }
  if (!localized) return catalog
  for (const locale of EXTENSION_LOCALES) {
    if (locale === 'en') continue
    const overrides = localized[locale]
    const bag: Record<string, string> = Object.assign({}, en)
    if (overrides) {
      for (const [key, value] of Object.entries(overrides)) {
        if (value !== undefined) bag[key] = value
      }
    }
    catalog[locale] = bag
  }
  return catalog
}

/** English README plus optional `README.<locale>.md` bodies for the Extension Manager. */
export function defineExtensionReadme(
  readme: string,
  locales?: Partial<Record<Exclude<ExtensionLocale, 'en'>, string>>
): { readme: string; readmeLocales?: Partial<Record<ExtensionLocale, string>> } {
  if (!locales) return { readme }
  const readmeLocales: Partial<Record<ExtensionLocale, string>> = {}
  for (const [locale, body] of Object.entries(locales) as Array<
    [Exclude<ExtensionLocale, 'en'>, string | undefined]
  >) {
    if (body?.trim()) readmeLocales[locale] = body
  }
  return Object.keys(readmeLocales).length > 0 ? { readme, readmeLocales } : { readme }
}

/** Collect `README.<locale>.md` (any folder) from a packed `files` map. */
export function readmeLocalesFromFiles(
  files: Record<string, string> | undefined
): Partial<Record<ExtensionLocale, string>> {
  const locales: Partial<Record<ExtensionLocale, string>> = {}
  if (!files) return locales
  for (const [path, content] of Object.entries(files)) {
    const base = path.replace(/\\/g, '/').split('/').pop() ?? ''
    const match = /^readme\.([a-z]{2})\.md$/i.exec(base)
    if (!match || !content.trim()) continue
    const locale = match[1].toLowerCase()
    if (isExtensionLocale(locale)) locales[locale] = content
  }
  return locales
}
