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

export function translateExtensionMessage(
  extensionId: string,
  key: string,
  params?: Record<string, string>
): string {
  const locale = getIdeLocale() as ExtensionLocale
  const resolved =
    lookupKey(runtimeCatalogs.get(extensionId), locale, key) ??
    lookupKey(manifestCatalogs.get(extensionId), locale, key) ??
    key
  if (!params) return resolved
  return Object.entries(params).reduce(
    (acc, [name, value]) => acc.replace(`{${name}}`, value),
    resolved
  )
}

export function extensionHasMessage(extensionId: string, key: string): boolean {
  const locale = getIdeLocale() as ExtensionLocale
  return (
    lookupKey(runtimeCatalogs.get(extensionId), locale, key) !== undefined ||
    lookupKey(manifestCatalogs.get(extensionId), locale, key) !== undefined
  )
}

/** Resolve a contribution string: catalog key when present, otherwise the literal. */
export function resolveExtensionText(
  extensionId: string,
  value: string | undefined,
  params?: Record<string, string>
): string {
  if (!value) return ''
  return translateExtensionMessage(extensionId, value, params)
}

export function resolveExtensionReadme(entry: {
  id: string
  readme?: string
  readmeLocales?: Partial<Record<ExtensionLocale, string>>
  files?: Record<string, string>
}): string | undefined {
  const locale = getIdeLocale() as ExtensionLocale
  if (extensionHasMessage(entry.id, 'readme')) {
    return translateExtensionMessage(entry.id, 'readme')
  }
  const merged = {
    ...readmeLocalesFromFiles(entry.files),
    ...entry.readmeLocales,
  }
  const localized = merged[locale] ?? merged.en
  if (localized?.trim()) return localized
  return entry.readme
}

/**
 * Prefer the extension catalog when `value` is a known key; otherwise host `hostKey` or the literal.
 */
export function resolveContributionLabel(
  extensionId: string,
  value: string,
  hostKey?: string
): string {
  if (extensionHasMessage(extensionId, value)) {
    return translateExtensionMessage(extensionId, value)
  }
  if (hostKey) return translateOr(hostKey, value)
  return value
}
