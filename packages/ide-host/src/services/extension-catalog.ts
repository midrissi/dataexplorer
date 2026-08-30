import type {
  ExtensionContributes,
  ExtensionEnvironment,
  ExtensionManifest,
} from '@4d/ide-extension-api'
import { resolveExtensionEnvironments } from './extension-environment'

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
  /** False when the current host is not in effective `environments` (own ∩ deps). */
  hostSupported: boolean
  /** Effective environments after intersecting with extensionDependencies. */
  environments: ExtensionEnvironment[]
  /** Other extension ids this package depends on. */
  extensionDependencies?: string[]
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
    hostSupported?: boolean
    /** Effective environments (own ∩ dependencies). Defaults to declared. */
    environments?: ExtensionEnvironment[]
    /** Overrides `manifest.readme` when the host loads README separately. */
    readme?: string
    unpackedPath?: string
  }
): ExtensionCatalogEntry {
  const environments = options.environments ?? resolveExtensionEnvironments(manifest)
  const hostSupported = options.hostSupported ?? true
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
    hostSupported,
    environments,
    extensionDependencies: manifest.extensionDependencies,
    readme: options.readme ?? manifest.readme,
    readmeLocales: manifest.readmeLocales,
    unpackedPath: options.unpackedPath,
  }
}
