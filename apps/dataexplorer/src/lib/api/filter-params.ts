import { consoleService } from '~/lib/console'
import { resolveEnvTemplates } from '~/lib/env'
import { getActiveEnvMap } from '~/lib/env/runtime'

/** Coerce a single UI filter param value (after env resolution) to an API value. */
export function coerceFilterParamValue(type: string, value: string): unknown {
  if (type === 'number') {
    const n = Number(value)
    return Number.isNaN(n) ? value : n
  }
  if (type === 'boolean') {
    const v = value.toLowerCase()
    return v === 'true' || v === '1'
  }
  if (type === 'date') {
    return value.trim() || null
  }
  if (type === 'json') {
    const trimmed = value.trim()
    if (!trimmed) return null
    try {
      return JSON.parse(trimmed)
    } catch {
      return value
    }
  }
  return value
}

/** Coerce UI filter params to API values (:1, :2, ...). */
export function coerceFilterParams(
  filterParams: Array<{ type: string; value: string }>,
  thisRoot?: unknown
): unknown[] {
  const map = getActiveEnvMap()
  const opts = thisRoot !== undefined ? { this: thisRoot } : undefined
  const unresolved: string[] = []
  const coerced = filterParams.map((p) => {
    const resolved = resolveEnvTemplates(p.value, map, opts)
    for (const key of resolved.unresolved) {
      if (!unresolved.includes(key)) unresolved.push(key)
    }
    return coerceFilterParamValue(p.type, resolved.text)
  })
  if (unresolved.length > 0) {
    consoleService.warn(`Unresolved environment variables: ${unresolved.join(', ')}`)
  }
  return coerced
}
