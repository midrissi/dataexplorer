import type { QueryConfig, QueryItem } from './types'

function isRecord(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === 'object' && !Array.isArray(value)
}

function asTrimmedString(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return ''
}

/** Best-effort: turn mistaken JSON filters into a 4D REST $filter string. */
export function coerceQueryFilter(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  if (!isRecord(value)) return ''

  const parts: string[] = []
  for (const [attr, raw] of Object.entries(value)) {
    if (!attr.trim()) continue
    if (typeof raw === 'string' || typeof raw === 'number' || typeof raw === 'boolean') {
      parts.push(`${attr} = ${JSON.stringify(raw)}`)
      continue
    }
    if (!isRecord(raw)) continue
    for (const [op, rhs] of Object.entries(raw)) {
      const operator = op.trim().toLowerCase()
      const literal =
        typeof rhs === 'string' || typeof rhs === 'number' || typeof rhs === 'boolean'
          ? JSON.stringify(rhs)
          : null
      if (literal == null) continue
      if (operator === 'startswith' || operator === 'start' || operator === 'begin') {
        parts.push(`${attr} begin ${literal}`)
      } else if (operator === 'endswith' || operator === 'end') {
        parts.push(`${attr} end ${literal}`)
      } else if (operator === 'contains' || operator === 'include') {
        parts.push(`${attr} % ${literal}`)
      } else if (operator === 'eq' || operator === '=' || operator === 'equals') {
        parts.push(`${attr} = ${literal}`)
      } else if (operator === 'neq' || operator === '!=' || operator === '<>') {
        parts.push(`${attr} != ${literal}`)
      } else if (operator === 'gt' || operator === '>') {
        parts.push(`${attr} > ${literal}`)
      } else if (operator === 'gte' || operator === '>=') {
        parts.push(`${attr} >= ${literal}`)
      } else if (operator === 'lt' || operator === '<') {
        parts.push(`${attr} < ${literal}`)
      } else if (operator === 'lte' || operator === '<=') {
        parts.push(`${attr} <= ${literal}`)
      }
    }
  }
  return parts.join(' AND ')
}

function coerceTop(value: unknown, fallback = 100): number | string {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) return Math.floor(value)
  if (typeof value === 'string' && value.trim()) return value.trim()
  return fallback
}

/**
 * Fix common AI mistakes on query configs:
 * - empty `queries[]` rows while top-level `dataClass` / `filter` / `limit` are set
 * - object filters instead of 4D REST filter strings
 * - `limit` instead of `top`
 */
export function normalizeQueryConfig(config: Record<string, unknown>): Record<string, unknown> {
  const cfg = { ...config } as QueryConfig & Record<string, unknown>
  const topLevelDataClass = asTrimmedString(cfg.dataClass)
  const topLevelFilter = coerceQueryFilter(cfg.filter)
  const topLevelTop = coerceTop(cfg.top ?? cfg.limit, 100)

  const rawQueries = Array.isArray(cfg.queries) ? cfg.queries : null
  if (rawQueries && rawQueries.length > 0) {
    const queries: QueryItem[] = rawQueries.map((item) => {
      const row: Record<string, unknown> = isRecord(item) ? item : {}
      const rowDataClass = asTrimmedString(row.dataClass)
      const dataClass = rowDataClass || topLevelDataClass
      const inherited = !rowDataClass && Boolean(topLevelDataClass)
      const filter =
        coerceQueryFilter(row.filter) || (inherited || !rowDataClass ? topLevelFilter : '')
      const top = inherited
        ? coerceTop(cfg.limit ?? cfg.top ?? row.top ?? row.limit, 100)
        : coerceTop(row.top ?? row.limit ?? topLevelTop, 100)
      return {
        id: typeof row.id === 'string' ? row.id : undefined,
        port: asTrimmedString(row.port),
        dataClass,
        filter,
        top,
      }
    })
    const hasAnyClass = queries.some((q) => q.dataClass)
    if (hasAnyClass) {
      return {
        queries: queries.map((q) => ({
          port: q.port || '',
          dataClass: q.dataClass,
          filter: q.filter || '',
          top: q.top ?? 100,
        })),
      }
    }
  }

  if (topLevelDataClass) {
    return {
      queries: [
        {
          port: '',
          dataClass: topLevelDataClass,
          filter: topLevelFilter,
          top: topLevelTop,
        },
      ],
    }
  }

  return {
    queries: [{ port: '', dataClass: '', filter: '', top: 100 }],
  }
}

/** Normalize log messages written by AI tools before they hit the store. */
export function normalizeLogConfig(config: Record<string, unknown>): Record<string, unknown> {
  const message = typeof config.message === 'string' ? config.message : ''
  // AI often writes {{inputs.<sourceNodeId>}}; templates only see target port names (e.g. in).
  const rewritten = message.replace(
    /\{\{\s*inputs\.([A-Za-z_][A-Za-z0-9_]*)\s*\}\}/g,
    '{{inputs.in}}'
  )
  if (rewritten === message) return config
  return { ...config, message: rewritten }
}

/** Normalize block config written by AI tools before it hits the store. */
export function normalizeAiNodeConfig(
  type: string,
  config: Record<string, unknown> | undefined
): Record<string, unknown> | undefined {
  if (!config) return config
  if (type === 'query') return normalizeQueryConfig(config)
  if (type === 'log') return normalizeLogConfig(config)
  return config
}
