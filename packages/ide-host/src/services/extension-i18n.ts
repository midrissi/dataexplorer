import {
  type ExtensionLocale,
  type ExtensionMessageCatalog,
  readmeLocalesFromFiles,
} from '@4d/ide-extension-api'
import { getIdeLocale, translateOr } from '../i18n/messages'

const manifestCatalogs = new Map<string, ExtensionMessageCatalog>()
const runtimeCatalogs = new Map<string, ExtensionMessageCatalog>()

function mergeCatalog(
  existing: ExtensionMessageCatalog,
  incoming: ExtensionMessageCatalog
): ExtensionMessageCatalog {
  const merged: ExtensionMessageCatalog = { ...existing }
  for (const [locale, bag] of Object.entries(incoming) as Array<
    [ExtensionLocale, Record<string, string> | undefined]
  >) {
    if (!bag) continue
    merged[locale] = { ...(merged[locale] ?? {}), ...bag }
  }
  return merged
}

function lookupKey(
  catalog: ExtensionMessageCatalog | undefined,
  locale: ExtensionLocale,
  key: string
): string | undefined {
  return catalog?.[locale]?.[key] ?? catalog?.en?.[key]
}

/** Catalog shipped on the manifest — kept even when the extension is disabled or deactivated. */
export function setManifestMessages(
  extensionId: string,
  catalog: ExtensionMessageCatalog | undefined
): void {
  if (!catalog) {
    manifestCatalogs.delete(extensionId)
    return
  }
  manifestCatalogs.set(extensionId, catalog)
}

export function registerExtensionMessages(
  extensionId: string,
  catalog: ExtensionMessageCatalog
): void {
  const existing = runtimeCatalogs.get(extensionId) ?? {}
  runtimeCatalogs.set(extensionId, mergeCatalog(existing, catalog))
}

export function unregisterExtensionMessages(extensionId: string): void {
  runtimeCatalogs.delete(extensionId)
}

function activeLocale(locale?: ExtensionLocale): ExtensionLocale {
  return locale ?? (getIdeLocale() as ExtensionLocale)
}

export function translateExtensionMessage(
  extensionId: string,
  key: string,
  params?: Record<string, string>,
  locale?: ExtensionLocale,
  /** Use when the package is not registered yet (e.g. install review). */
  catalog?: ExtensionMessageCatalog
): string {
  const resolvedLocale = activeLocale(locale)
  const resolved =
    lookupKey(catalog, resolvedLocale, key) ??
    lookupKey(runtimeCatalogs.get(extensionId), resolvedLocale, key) ??
    lookupKey(manifestCatalogs.get(extensionId), resolvedLocale, key) ??
    key
  if (!params) return resolved
  return Object.entries(params).reduce(
    (acc, [name, value]) => acc.replace(`{${name}}`, value),
    resolved
  )
}

export function extensionHasMessage(
  extensionId: string,
  key: string,
  locale?: ExtensionLocale,
  catalog?: ExtensionMessageCatalog
): boolean {
  const resolvedLocale = activeLocale(locale)
  return (
    lookupKey(catalog, resolvedLocale, key) !== undefined ||
    lookupKey(runtimeCatalogs.get(extensionId), resolvedLocale, key) !== undefined ||
    lookupKey(manifestCatalogs.get(extensionId), resolvedLocale, key) !== undefined
  )
}

/** Resolve a contribution string: catalog key when present, otherwise the literal. */
export function resolveExtensionText(
  extensionId: string,
  value: string | undefined,
  params?: Record<string, string>,
  locale?: ExtensionLocale,
  catalog?: ExtensionMessageCatalog
): string {
  if (!value) return ''
  return translateExtensionMessage(extensionId, value, params, locale, catalog)
}

export function resolveExtensionReadme(
  entry: {
    id: string
    readme?: string
    readmeLocales?: Partial<Record<ExtensionLocale, string>>
    files?: Record<string, string>
  },
  locale?: ExtensionLocale
): string | undefined {
  const resolvedLocale = activeLocale(locale)
  const merged = {
    ...readmeLocalesFromFiles(entry.files),
    ...entry.readmeLocales,
  }
  const localized = merged[resolvedLocale] ?? merged.en
  if (localized?.trim()) return localized
  if (extensionHasMessage(entry.id, 'readme', resolvedLocale)) {
    return translateExtensionMessage(entry.id, 'readme', undefined, resolvedLocale)
  }
  return entry.readme
}

/**
 * Prefer the extension catalog when `value` is a known key; otherwise host `hostKey` or the literal.
 */
export function resolveContributionLabel(
  extensionId: string,
  value: string,
  hostKey?: string,
  locale?: ExtensionLocale
): string {
  if (extensionHasMessage(extensionId, value, locale)) {
    return translateExtensionMessage(extensionId, value, undefined, locale)
  }
  if (hostKey) return translateOr(hostKey, value)
  return value
}
