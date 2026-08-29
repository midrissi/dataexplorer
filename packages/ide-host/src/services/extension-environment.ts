import type { ExtensionEnvironment, ExtensionManifest } from '@4d/ide-extension-api'

/** Current IDE shell: Tauri desktop vs browser. */
export function getIdeHostEnvironment(): ExtensionEnvironment {
  if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) return 'desktop'
  return 'browser'
}

const VALID_ENVIRONMENTS = new Set<ExtensionEnvironment>(['browser', 'desktop'])

/**
 * Normalize declared environments. Missing / empty declarations default to
 * desktop-only so legacy packages never activate in the browser by accident.
 */
export function resolveExtensionEnvironments(
  manifest: Pick<ExtensionManifest, 'environments'> | { environments?: unknown }
): ExtensionEnvironment[] {
  const raw = manifest.environments
  if (!Array.isArray(raw) || raw.length === 0) return ['desktop']
  const resolved = raw.filter(
    (entry): entry is ExtensionEnvironment =>
      typeof entry === 'string' && VALID_ENVIRONMENTS.has(entry as ExtensionEnvironment)
  )
  return resolved.length > 0 ? [...new Set(resolved)] : ['desktop']
}

export function extensionSupportsHostEnvironment(
  manifest: Pick<ExtensionManifest, 'environments'> | { environments?: unknown },
  environment: ExtensionEnvironment = getIdeHostEnvironment()
): boolean {
  return resolveExtensionEnvironments(manifest).includes(environment)
}
