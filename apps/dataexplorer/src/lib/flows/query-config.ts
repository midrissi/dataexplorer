/** Shared List/query config helpers (block + inspector + ports). */

import type { FlowPort, QueryConfig, QueryItem } from './types'

const PORT_NAME_RE = /^[A-Za-z_][A-Za-z0-9_]*$/

function isTemplateExpr(value: string): boolean {
  return value.includes('{{')
}

function sanitizePortName(raw: string, fallback: string): string {
  const trimmed = raw.trim()
  if (trimmed && PORT_NAME_RE.test(trimmed) && !isTemplateExpr(trimmed)) return trimmed
  const fb = fallback.trim()
  if (fb && PORT_NAME_RE.test(fb) && !isTemplateExpr(fb)) return fb
  const fromFallback = fb.replace(/[^A-Za-z0-9_]/g, '_')
  if (fromFallback && PORT_NAME_RE.test(fromFallback) && !isTemplateExpr(fb)) return fromFallback
  return 'stdout'
}

/** Normalize legacy single query or `queries[]` into a list. */
export function resolveQueryItems(cfg: QueryConfig): QueryItem[] {
  if (Array.isArray(cfg.queries) && cfg.queries.length > 0) {
    const out: QueryItem[] = []
    const seenPorts = new Set<string>()
    for (const item of cfg.queries) {
      const dataClass = String(item?.dataClass ?? '').trim()
      if (!dataClass) continue
      const port = sanitizePortName(String(item?.port ?? dataClass), dataClass)
      let unique = port
      let n = 2
      while (seenPorts.has(unique)) {
        unique = `${port}_${n}`
        n += 1
      }
      seenPorts.add(unique)
      out.push({
        id: typeof item?.id === 'string' && item.id.trim() ? item.id.trim() : undefined,
        port: unique,
        dataClass,
        filter: item?.filter,
        top: item?.top ?? cfg.top ?? 100,
      })
    }
    if (out.length > 0) return out
    // Fall through when every queries[] row lacked dataClass (common AI mistake).
  }

  const dataClass = String(cfg.dataClass ?? '').trim()
  if (!dataClass) return []
  return [
    {
      port: sanitizePortName(dataClass, 'stdout'),
      dataClass,
      filter: typeof cfg.filter === 'string' ? cfg.filter : undefined,
      top: cfg.top ?? 100,
    },
  ]
}

export function queryOutputPorts(cfg: QueryConfig): FlowPort[] {
  const queries = resolveQueryItems(cfg)
  if (queries.length === 0) return [{ name: 'stdout' }]
  return queries.map((item) => ({
    name: item.port ?? sanitizePortName(item.dataClass, 'stdout'),
    label: item.dataClass || undefined,
  }))
}
