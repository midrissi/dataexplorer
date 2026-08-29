import type { ExtensionContributes, ExtensionManifest } from '@4d/ide-extension-api'

export type ExtensionCatalogEntry = {
  id: string
  displayName: string
  description?: string
  version?: string
  publisher?: string
  icon?: string
  files?: Record<string, string>
  builtin: boolean
  required: boolean
  enabled: boolean
  readme?: string
  readmeLocales?: import('@4d/ide-extension-api').ExtensionManifest['readmeLocales']
  contributes: ExtensionContributes
  /** Absolute folder path when loaded as an unpacked (dev) extension. */
  unpackedPath?: string
}

let catalog: ExtensionCatalogEntry[] = []
const listeners = new Set<() => void>()

export function setExtensionCatalog(entries: ExtensionCatalogEntry[]): void {
  catalog = entries
  for (const listener of listeners) listener()
}

export function getExtensionCatalog(): ExtensionCatalogEntry[] {
  return catalog
}

export function subscribeExtensionCatalog(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function toCatalogEntry(
  manifest: ExtensionManifest,
  options: {
    builtin: boolean
    required: boolean
    enabled: boolean
    /** Overrides `manifest.readme` when the host loads README separately. */
    readme?: string
    unpackedPath?: string
  }
): ExtensionCatalogEntry {
  return {
    id: manifest.id,
    displayName: manifest.displayName,
    description: manifest.description,
    version: manifest.version,
    publisher: manifest.publisher,
    icon: manifest.icon,
    files: manifest.files,
    contributes: manifest.contributes,
    builtin: options.builtin,
    required: options.required,
    enabled: options.enabled,
    readme: options.readme ?? manifest.readme,
    readmeLocales: manifest.readmeLocales,
    unpackedPath: options.unpackedPath,
  }
}
