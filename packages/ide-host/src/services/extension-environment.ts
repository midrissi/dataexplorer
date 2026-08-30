import type { ExtensionEnvironment, ExtensionManifest } from '@4d/ide-extension-api'

/** Current IDE shell: Tauri desktop vs browser. */
export function getIdeHostEnvironment(): ExtensionEnvironment {
  if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) return 'desktop'
  return 'browser'
}

const VALID_ENVIRONMENTS = new Set<ExtensionEnvironment>(['browser', 'desktop'])
const ALL_ENVIRONMENTS: ExtensionEnvironment[] = ['browser', 'desktop']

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

/** Manifest slice used to compute environment ∩ dependency graph. */
export type ExtensionEnvironmentNode = {
  id: string
  environments?: ExtensionEnvironment[] | unknown
  extensionDependencies?: string[]
}

export function intersectEnvironments(
  left: readonly ExtensionEnvironment[],
  right: readonly ExtensionEnvironment[]
): ExtensionEnvironment[] {
  return left.filter((env) => right.includes(env))
}

/**
 * Effective environments for an extension: intersection of its own
 * `environments` with those of every known transitive `extensionDependencies`
 * entry. Missing deps do not constrain (activation still blocks separately).
 *
 * Example: `4d.core` declares browser+desktop but depends on `4d.lsp` (desktop)
 * → effective environments are `['desktop']`.
 */
export function resolveEffectiveEnvironments(
  id: string,
  byId: ReadonlyMap<string, ExtensionEnvironmentNode>
): ExtensionEnvironment[] {
  const cache = new Map<string, ExtensionEnvironment[]>()
  const visiting = new Set<string>()

  const visit = (currentId: string): ExtensionEnvironment[] => {
    const cached = cache.get(currentId)
    if (cached) return cached
    if (visiting.has(currentId)) {
      const self = byId.get(currentId)
      return self ? resolveExtensionEnvironments(self) : [...ALL_ENVIRONMENTS]
    }

    visiting.add(currentId)
    const node = byId.get(currentId)
    if (!node) {
      // Unknown dependency — do not invent a constraint.
      const open = [...ALL_ENVIRONMENTS]
      cache.set(currentId, open)
      visiting.delete(currentId)
      return open
    }

    let envs = resolveExtensionEnvironments(node)
    for (const depId of node.extensionDependencies ?? []) {
      envs = intersectEnvironments(envs, visit(depId))
    }
    cache.set(currentId, envs)
    visiting.delete(currentId)
    return envs
  }

  return visit(id)
}

export function extensionSupportsEffectiveHostEnvironment(
  id: string,
  byId: ReadonlyMap<string, ExtensionEnvironmentNode>,
  environment: ExtensionEnvironment = getIdeHostEnvironment()
): boolean {
  return resolveEffectiveEnvironments(id, byId).includes(environment)
}

export function buildExtensionEnvironmentIndex(
  nodes: readonly ExtensionEnvironmentNode[]
): Map<string, ExtensionEnvironmentNode> {
  return new Map(nodes.map((node) => [node.id, node]))
}
