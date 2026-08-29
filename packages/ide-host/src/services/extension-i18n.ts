import type { ExtensionLocale, ExtensionMessageCatalog } from '@4d/ide-extension-api'
import { getIdeLocale } from '../i18n/messages'

const catalogs = new Map<string, ExtensionMessageCatalog>()

export function registerExtensionMessages(
  extensionId: string,
  catalog: ExtensionMessageCatalog
): void {
  const existing = catalogs.get(extensionId) ?? {}
  const merged: ExtensionMessageCatalog = { ...existing }
  for (const [locale, bag] of Object.entries(catalog) as Array<
    [ExtensionLocale, Record<string, string> | undefined]
  >) {
    if (!bag) continue
    merged[locale] = { ...(merged[locale] ?? {}), ...bag }
  }
  catalogs.set(extensionId, merged)
}

export function unregisterExtensionMessages(extensionId: string): void {
  catalogs.delete(extensionId)
}

export function translateExtensionMessage(
  extensionId: string,
  key: string,
  params?: Record<string, string>
): string {
  const catalog = catalogs.get(extensionId)
  const locale = getIdeLocale() as ExtensionLocale
  const resolved = catalog?.[locale]?.[key] ?? catalog?.en?.[key] ?? key
  if (!params) return resolved
  return Object.entries(params).reduce(
    (acc, [name, value]) => acc.replace(`{${name}}`, value),
    resolved
  )
}
