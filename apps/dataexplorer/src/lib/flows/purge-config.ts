/** Shared purge config helpers (block + IO). */

import type { PurgeConfig, PurgeMode } from '../types'

export function resolvePurgeDataClasses(cfg: PurgeConfig): string[] {
  const fromList = (cfg.dataClasses ?? [])
    .map((name) => String(name ?? '').trim())
    .filter(Boolean)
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
