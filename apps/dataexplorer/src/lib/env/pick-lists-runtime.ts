import { api } from '~/lib/api'
import { getCurrentBaseId } from '~/lib/storage'
import { useListsStore } from '~/store/lists'
import {
  collectInlineListRefs,
  collectReferencedPickListNames,
  collectTemplateTexts,
  createPickListValuesCache,
  PICK_LIST_DEFAULT_LIMIT,
  type PickListDistinctLoader,
  stringifyDistinctValue,
} from './pick-lists'

const inlineListValuesCache = createPickListValuesCache()

function inlineListCacheId(ref: { key: string; top?: number; entitySetId?: string }): string {
  return `${ref.key}\0${ref.top ?? PICK_LIST_DEFAULT_LIMIT}\0${ref.entitySetId ?? ''}`
}

/** Loader used by ensurePickLists — kept outside the store to avoid api↔store cycles. */
export const loadPickListDistinctValues: PickListDistinctLoader = async ({
  dataclass,
  attribute,
  top,
  entitySetId,
}) => {
  let raw: unknown[] = []
  try {
    const result = await api.getDistinctValues({
      dataclass,
      attribute,
      top,
      ...(entitySetId ? { entitySetId } : {}),
    })
    raw = result.values
  } catch {
    raw = []
  }

  let values = distinctValueStrings(raw, attribute)
  if (values.length === 0) {
    values = await loadDistinctFromEntities({ dataclass, attribute, top, entitySetId })
  }
  return {
    values,
    truncated: values.length >= top,
  }
}

function distinctValueStrings(raw: readonly unknown[], attribute: string): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const item of raw) {
    const text = stringifyDistinctValue(item, attribute)
    if (text == null || seen.has(text)) continue
    seen.add(text)
    out.push(text)
  }
  return out
}

async function loadDistinctFromEntities(params: {
  dataclass: string
  attribute: string
  top: number
  entitySetId?: string
}): Promise<string[]> {
  try {
    const page = await api.getEntities(params.dataclass, {
      top: params.top,
      select: [params.attribute],
      createEntitySet: false,
      ...(params.entitySetId ? { entitySetId: params.entitySetId } : {}),
    })
    return distinctValueStrings(page.entities, params.attribute)
  } catch {
    return []
  }
}

/** Ensure named `$lists` are loaded across merged scopes. */
export function ensureCurrentPickLists(names: readonly string[]) {
  return useListsStore.getState().ensurePickLists(names, loadPickListDistinctValues)
}

/**
 * Load distinct values for inline `ds.Dataclass.Attribute` references found in
 * template text(s) and return a map ready to merge into `ResolveEnvOptions.lists`.
 *
 * Usage:
 *   const inlineLists = await loadInlineListRefs(['{{$pick | from:ds.Employee.ID}}'])
 *   resolveEnvTemplates(text, map, { lists: { ...namedLists, ...inlineLists } })
 */
export async function loadInlineListRefs(
  texts: readonly string[]
): Promise<Record<string, readonly string[]>> {
  const refs = collectInlineListRefs(texts)
  if (refs.length === 0) return {}

  const baseId = getCurrentBaseId() ?? ''
  const results = await Promise.allSettled(
    refs.map(async (ref) => {
      const top = ref.top ?? PICK_LIST_DEFAULT_LIMIT
      const result = await inlineListValuesCache.ensure(
        baseId,
        inlineListCacheId(ref),
        {
          dataclass: ref.dataclass,
          attribute: ref.attribute,
          top,
          ...(ref.entitySetId ? { entitySetId: ref.entitySetId } : {}),
        },
        loadPickListDistinctValues
      )
      return { key: ref.key, values: result.values }
    })
  )

  const out: Record<string, readonly string[]> = {}
  for (const result of results) {
    if (result.status === 'fulfilled' && result.value.values.length > 0) {
      out[result.value.key] = result.value.values
    }
  }
  return out
}

function uniqueReferencedPickListNames(texts: readonly string[]): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const text of texts) {
    for (const name of collectReferencedPickListNames(text)) {
      if (seen.has(name)) continue
      seen.add(name)
      out.push(name)
    }
  }
  return out
}

/**
 * Prefetch named `$lists` and inline `ds.Class.Attr` values referenced by templates.
 * Used by entity create/update so `$pick | from:ds.Employee.ID` resolves the same as anonymize.
 */
export async function loadListsForTemplateTexts(
  texts: readonly string[]
): Promise<Record<string, readonly string[]>> {
  if (texts.length === 0) return useListsStore.getState().getPickListsResolveMap()

  const namedNames = uniqueReferencedPickListNames(texts)
  const [inlineLists, namedResult] = await Promise.all([
    loadInlineListRefs(texts),
    namedNames.length > 0
      ? ensureCurrentPickLists(namedNames)
      : Promise.resolve({ lists: {} as Record<string, readonly string[]> }),
  ])
  return {
    ...useListsStore.getState().getPickListsResolveMap(),
    ...namedResult.lists,
    ...inlineLists,
  }
}

/** Collect template strings from one or more JSON-compatible values, then prefetch lists. */
export async function loadListsForValues(
  values: readonly unknown[]
): Promise<Record<string, readonly string[]>> {
  return loadListsForTemplateTexts(values.flatMap(collectTemplateTexts))
}
