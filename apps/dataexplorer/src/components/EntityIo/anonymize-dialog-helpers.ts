import type { TextPreviewMode } from '~/components/HttpClient/TextPreviewPanel'
import { isAbortError } from '~/lib/abort'
import { api } from '~/lib/api'
import type { EntityIoFormatId } from '~/lib/entity-io'

/** Keep one in-flight sample fetch per selection (covers Strict Mode remount). */
const anonymizeSampleInflight = new Map<string, Promise<Record<string, unknown>[]>>()

export function fetchAnonymizeSampleRows(
  dataclassName: string,
  entitySetId: string,
  top = 5
): Promise<Record<string, unknown>[]> {
  const key = `${dataclassName}\0${entitySetId}\0${top}`
  const existing = anonymizeSampleInflight.get(key)
  if (existing) return existing
  const promise = api
    .getEntities(dataclassName, { entitySetId, top, page: 1 })
    .then((page) => page.entities as Record<string, unknown>[])
    .finally(() => {
      if (anonymizeSampleInflight.get(key) === promise) {
        anonymizeSampleInflight.delete(key)
      }
    })
  anonymizeSampleInflight.set(key, promise)
  return promise
}

/** Keep the previous object identity when no new list values arrived. */
export function mergeReadyLists(
  prev: Record<string, readonly string[]>,
  next: Record<string, readonly string[]>
): Record<string, readonly string[]> {
  for (const [name, values] of Object.entries(next)) {
    if (prev[name] !== values) return { ...prev, ...next }
  }
  return prev
}

export function parseAnonymizeSeed(seed: string): number | undefined {
  const seedNum = seed.trim() ? Number(seed) : undefined
  return Number.isFinite(seedNum) ? seedNum : undefined
}

export function parseAnonymizeLimit(limit: string): number | undefined {
  const trimmed = limit.trim()
  if (!trimmed) return undefined
  const n = Number(trimmed)
  if (!Number.isInteger(n) || n < 1) return undefined
  return n
}

/** How many entities to anonymize; empty limit uses the entity-set size. */
export function resolveAnonymizeLimit(
  limitInput: string,
  selectionCount: number | null | undefined
): number | undefined {
  const parsed = parseAnonymizeLimit(limitInput)
  if (parsed != null) {
    if (selectionCount != null && selectionCount >= 0) return Math.min(parsed, selectionCount)
    return parsed
  }
  if (selectionCount != null && selectionCount > 0) return selectionCount
  return undefined
}

export type AnonymizeCountParts = {
  limit: number
  entitySet: number | null
  dataclass: number | null
}

/** Chosen limit / entity-set size / dataclass size for the Faker badge. */
export function anonymizeCountParts(
  limitInput: string,
  selectionCount: number | null | undefined,
  dataclassCount: number | null | undefined
): AnonymizeCountParts | null {
  const entitySet = selectionCount != null && selectionCount >= 0 ? selectionCount : null
  const limit = resolveAnonymizeLimit(limitInput, selectionCount)
  const dataclass = dataclassCount != null && dataclassCount >= 0 ? dataclassCount : null
  if (limit == null && entitySet == null && dataclass == null) return null
  return {
    limit: limit ?? entitySet ?? 0,
    entitySet,
    dataclass,
  }
}

const ANONYMIZE_PREVIEW_SAMPLE = 5

export function anonymizePreviewTop(limit: number | undefined): number {
  if (limit == null) return ANONYMIZE_PREVIEW_SAMPLE
  return Math.max(1, Math.min(ANONYMIZE_PREVIEW_SAMPLE, limit))
}

export function isAnonymizeAbortError(error: unknown): boolean {
  return isAbortError(error)
}

export function previewModeForFormat(formatId: EntityIoFormatId): TextPreviewMode {
  switch (formatId) {
    case 'json':
    case 'json-rest':
      return 'json'
    case 'csv':
    case 'tsv':
      return 'csv'
    case 'html':
      return 'html'
    case 'markdown':
      return 'markdown'
    default:
      return 'code'
  }
}
