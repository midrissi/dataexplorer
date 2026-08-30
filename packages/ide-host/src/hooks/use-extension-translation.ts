import { useCallback } from 'react'
import { useIdeTranslation } from '../i18n/provider'
import type { ExtensionCatalogEntry } from '../services/extension-catalog'
import {
  resolveExtensionReadme,
  resolveExtensionText,
  translateExtensionMessage,
} from '../services/extension-i18n'

/** Translate an extension catalog key and re-render when the 4D Code locale changes. */
export function useExtensionTranslation(extensionId: string) {
  const { locale } = useIdeTranslation()
  return useCallback(
    (key: string, params?: Record<string, string>) =>
      translateExtensionMessage(extensionId, key, params, locale),
    [locale, extensionId]
  )
}

/** Display name, description, and README for an Extension Manager entry. */
export function useLocalizedExtension(entry: ExtensionCatalogEntry) {
  const { locale } = useIdeTranslation()
  return {
    displayName: resolveExtensionText(entry.id, entry.displayName, undefined, locale),
    description: entry.description
      ? resolveExtensionText(entry.id, entry.description, undefined, locale)
      : undefined,
    readme: resolveExtensionReadme(entry, locale),
  }
}
