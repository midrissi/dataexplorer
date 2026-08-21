import type { EntitySetOperator } from '@4d/rest'
import { RESTClient } from '@4d/rest'
import { getBaseUrl, getCustomHeaders, getLoggingFetch, getTimeout } from '~/lib/platform'
import { getDataclassCustomizations, setCurrentBaseId } from '~/lib/storage'
import { type DataclassCustomization, useSettingsStore } from '~/store/settings'
import { useTabsStore } from '~/store/tabs'

/** Live-bound REST client (reassigned by {@link reconfigureClient}). */
export let client = new RESTClient({
  baseUrl: getBaseUrl(),
  headers: getCustomHeaders(),
  timeout: getTimeout(),
  fetch: getLoggingFetch(),
})

let storageInitialized = false

/** Current entity set per dataclass; released when query (filter/sort/select) changes. */
export const currentEntitySetByDataclass = new Map<
  string,
  { queryKey: string; entitySetId: string }
>()

/**
 * Reconfigure the REST client with new connection settings.
 * Called from the desktop app when the user connects to a server.
 */
export function reconfigureClient(config: {
  baseUrl: string
  headers?: Record<string, string>
  timeout?: number
}): void {
  client = new RESTClient({
    baseUrl: config.baseUrl,
    headers: config.headers,
    timeout: config.timeout,
    fetch: getLoggingFetch(),
  })
  storageInitialized = false
  currentEntitySetByDataclass.clear()
}

/** Clear entity set cache (for testing only). */
export function clearEntitySetCache(): void {
  currentEntitySetByDataclass.clear()
}

/** Clear the in-memory REST catalog cache so the next catalog read hits the network. */
export function clearCatalogCache(): void {
  client.catalog.clearCache()
}

/**
 * Clear catalog cache and storage init flag so the next initializeStorage() refetches the catalog.
 * Call after successful access key login so subsequent requests use the new session.
 */
export function clearCatalogCacheAndStorage(): void {
  clearCatalogCache()
  storageInitialized = false
}

/**
 * Initialize storage with the base BASEID.
 * Call once when the catalog is first fetched.
 */
export async function initializeStorage(): Promise<void> {
  if (storageInitialized) {
    return
  }

  const catalog = await client.catalog.getAllWithMetadataCached()
  const baseId = catalog.__BASEID ?? catalog.__UNIQID
  if (baseId) {
    setCurrentBaseId(baseId)
    useTabsStore.getState().rehydrateTabs()
    const customizations = getDataclassCustomizations() as Record<string, DataclassCustomization>
    useSettingsStore.setState({ dataclassCustomizations: customizations })
  }

  storageInitialized = true
}

export function normalizeEntitySetOperator(operator: string): EntitySetOperator | null {
  const normalized = operator.trim().toUpperCase()
  if (
    normalized === 'AND' ||
    normalized === 'OR' ||
    normalized === 'EXCEPT' ||
    normalized === 'INTERSECT'
  ) {
    return normalized
  }
  return null
}
