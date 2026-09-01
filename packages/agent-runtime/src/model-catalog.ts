import type { ModelCatalogEntry } from './types'

/**
 * Provider-agnostic role defaults. Users can override `fast` via settings
 * and `strong` via the selected model. Match keys are normalized provider ids.
 */
export const DEFAULT_MODEL_CATALOG: readonly ModelCatalogEntry[] = [
  {
    providerId: 'anthropic',
    fast: 'claude-haiku-4-5-20251001',
    strong: 'claude-sonnet-4-6',
  },
  {
    providerId: 'openai-native',
    // Catalog placeholders only — resolveModelForRole prefers the selected model
    // unless `fastModel` is set (many OpenAI orgs gate mini/4o without verification).
    fast: 'gpt-4o',
    strong: 'gpt-4o',
  },
  {
    providerId: 'openai',
    fast: 'gpt-4o',
    strong: 'gpt-4o',
  },
  {
    providerId: 'openrouter',
    fast: 'anthropic/claude-haiku-4.5',
    strong: 'anthropic/claude-sonnet-4',
  },
]

export function normalizeProviderId(provider: string): string {
  const normalized = provider.trim().toLowerCase()
  if (normalized === 'openai') return 'openai-native'
  return normalized || 'anthropic'
}

export function resolveCatalogEntry(
  providerId: string,
  catalog: readonly ModelCatalogEntry[] = DEFAULT_MODEL_CATALOG
): ModelCatalogEntry {
  const id = normalizeProviderId(providerId)
  const found = catalog.find((entry) => entry.providerId === id)
  if (found) return found
  return (
    catalog.find((entry) => entry.providerId === 'anthropic') ?? {
      providerId: id,
      fast: 'claude-haiku-4-5-20251001',
      strong: 'claude-sonnet-4-6',
    }
  )
}

export function resolveModelForRole(options: {
  providerId: string
  role: 'fast' | 'strong'
  /** User-selected strong model. */
  modelId?: string
  /** Optional fast-model override. */
  fastModel?: string
  /** When fixed, always return the selected modelId. */
  routing?: 'auto' | 'alwaysStrong' | 'alwaysFast' | 'fixed'
  catalog?: readonly ModelCatalogEntry[]
}): string {
  const entry = resolveCatalogEntry(options.providerId, options.catalog)
  const strong = options.modelId?.trim() || entry.strong
  if (options.routing === 'fixed' && strong) {
    return strong
  }
  if (options.role === 'strong') {
    return strong
  }
  const fast = options.fastModel?.trim()
  // OpenAI orgs often gate default “cheap” ids; prefer the selected model unless
  // the user explicitly set fastModel (avoids a failed round-trip every Auto turn).
  if (normalizeProviderId(options.providerId) === 'openai-native') {
    return fast || strong
  }
  return fast || entry.fast
}
