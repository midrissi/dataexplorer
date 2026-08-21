import type { CatalogAllResponse, CatalogWithMetadataExpanded } from '@4d/rest'
import { COUNT_FETCH_CONCURRENCY, mapWithConcurrency } from '~/lib/dataclass-counts'
import { getCurrentBaseId } from '~/lib/storage'
import type { Dataclass } from '~/store'

import { client } from './client'

/**
 * Catalog names only — no entity counts (fast connect path for large schemas).
 */
export async function getDataclassList(): Promise<Dataclass[]> {
  const catalog = await client.catalog.getAllWithMetadataCached()
  if (!catalog.dataClasses || catalog.dataClasses.length === 0) {
    return []
  }
  return catalog.dataClasses.map((dc) => ({
    name: dc.name,
    collectionName: dc.collectionName,
    count: null,
  }))
}

/**
 * Entity count for one dataclass (`$top=0` → `__COUNT`).
 * Failed counts resolve to `0` so the UI can show a loaded value.
 */
export async function getDataclassCount(name: string): Promise<number> {
  try {
    return await client.dataclass(name).count()
  } catch {
    return 0
  }
}

/**
 * Fetch counts for many dataclasses with bounded concurrency.
 */
export async function getDataclassCounts(
  names: readonly string[],
  options?: { concurrency?: number }
): Promise<Map<string, number>> {
  const concurrency = options?.concurrency ?? COUNT_FETCH_CONCURRENCY
  const pairs = await mapWithConcurrency(names, concurrency, async (name) => {
    const count = await getDataclassCount(name)
    return [name, count] as const
  })
  return new Map(pairs)
}

/**
 * Catalog list + all entity counts (pooled). Prefer list + selective counts for UI.
 */
export async function getDataclasses(): Promise<Dataclass[]> {
  const list = await getDataclassList()
  if (list.length === 0) return []
  const counts = await getDataclassCounts(list.map((dc) => dc.name))
  return list.map((dc) => ({
    ...dc,
    count: counts.get(dc.name) ?? 0,
  }))
}

/**
 * Get full catalog metadata (cached by REST client).
 */
export async function getCatalog(): Promise<CatalogAllResponse> {
  return client.catalog.getAllWithMetadataCached()
}

/**
 * Database identity from catalog metadata (`$metadata=full`).
 */
export async function getDatabaseIdentity(): Promise<{
  uniqId: string | null
  baseId: string | null
  name: string | null
}> {
  const catalog: CatalogWithMetadataExpanded = await client.catalog.getAllWithMetadataCached()
  return {
    uniqId: catalog.__UNIQID ?? null,
    baseId: catalog.__BASEID ?? getCurrentBaseId(),
    name: catalog.__NAME ?? null,
  }
}

/**
 * Get dataclass schema (attributes)
 */
export async function getDataclassSchema(dataclassName: string) {
  const catalog = await client.catalog.getAllWithMetadataCached()
  const dc = catalog.dataClasses.find((d) => d.name === dataclassName)

  if (!dc) {
    throw new Error(`Dataclass ${dataclassName} not found in catalog`)
  }

  return {
    dataclass: dc.name,
    attributes: (dc.attributes || []).map((attr) => ({
      name: attr.name,
      type: attr.type,
      kind: attr.kind,
      behavior: attr.behavior,
      indexed: attr.indexed ?? false,
      unique: attr.unique ?? false,
      readOnly: attr.readOnly ?? false,
      autosequence: (attr as { autosequence?: boolean }).autosequence ?? false,
      // Relation metadata — used by null relatedEntity display
      foreignKey: attr.foreignKey,
      inverseName: attr.inverseName,
      path: attr.path,
      scope: attr.scope,
    })),
    key: dc.key?.[0]?.name,
  }
}
