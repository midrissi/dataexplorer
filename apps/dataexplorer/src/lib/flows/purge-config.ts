/** Shared purge config helpers (block + IO + ports). */

import type { FlowPort, PurgeConfig, PurgeMode } from './types'

const PORT_NAME_RE = /^[A-Za-z_][A-Za-z0-9_]*$/

function sanitizePortName(raw: string, fallback: string): string {
  const trimmed = raw.trim()
  if (trimmed && PORT_NAME_RE.test(trimmed)) return trimmed
  const fromFallback = fallback.trim().replace(/[^A-Za-z0-9_]/g, '_')
  if (fromFallback && PORT_NAME_RE.test(fromFallback)) return fromFallback
  return 'stdout'
}

export function resolvePurgeDataClasses(cfg: PurgeConfig): string[] {
  const fromList = (cfg.dataClasses ?? []).map((name) => String(name ?? '').trim()).filter(Boolean)
  if (fromList.length > 0) return [...new Set(fromList)]
  const single = String(cfg.dataClass ?? '').trim()
  return single ? [single] : []
}

export function resolvePurgeMode(cfg: PurgeConfig): PurgeMode {
  if (cfg.mode === 'query' || cfg.mode === 'entitySet' || cfg.mode === 'all') {
    return cfg.mode
  }
  if (String(cfg.entitySetId ?? '').trim()) return 'entitySet'
  if (String(cfg.filter ?? '').trim()) return 'query'
  return 'all'
}

/** One output port per dataclass (like CSV import / list query). */
export function purgeOutputPorts(cfg: PurgeConfig): FlowPort[] {
  const classes = resolvePurgeDataClasses(cfg)
  if (classes.length === 0) return [{ name: 'stdout' }]
  const seen = new Set<string>()
  const ports: FlowPort[] = []
  for (const dataClass of classes) {
    const base = sanitizePortName(dataClass, 'stdout')
    let name = base
    let n = 2
    while (seen.has(name)) {
      name = `${base}_${n}`
      n += 1
    }
    seen.add(name)
    ports.push({ name, label: dataClass })
  }
  return ports
}
