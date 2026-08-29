import type { ExtensionCatalogEntry } from '../services/extension-catalog'

/** Short badge / status label when the host does not support an extension. */
export function unsupportedHostLabel(
  entry: Pick<ExtensionCatalogEntry, 'environments'>,
  t: (key: string) => string
): string {
  const desktop = entry.environments.includes('desktop')
  const browser = entry.environments.includes('browser')
  if (desktop && !browser) return t('extensions.desktopOnly')
  if (browser && !desktop) return t('extensions.browserOnly')
  return t('extensions.unsupportedHost')
}
