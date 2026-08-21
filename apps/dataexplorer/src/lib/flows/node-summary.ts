import './blocks'
import { getFlowBlock } from './blocks/registry'
import type { FlowNodeType } from './types'

const HIDDEN_CONFIG_KEYS = new Set(['disabledBuiltInHeaders'])

function formatConfigValue(value: unknown): string {
  if (value == null) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return String(value)
  }
}

/** Flattened config rows for the canvas info popover. */
export function flowNodeConfigEntries(
  config: Record<string, unknown> | undefined
): Array<{ key: string; value: string }> {
  const c = config ?? {}
  const entries: Array<{ key: string; value: string }> = []
  for (const [key, raw] of Object.entries(c)) {
    if (HIDDEN_CONFIG_KEYS.has(key)) continue
    if (raw == null || raw === '') continue
    if (Array.isArray(raw) && raw.length === 0) continue
    if (typeof raw === 'object' && !Array.isArray(raw) && Object.keys(raw).length === 0) continue
    const value = formatConfigValue(raw).trim()
    if (!value || value === '{}' || value === '[]') continue
    entries.push({ key, value })
  }
  return entries
}

/** Primary config fields shown in the canvas info tooltip. */
export function flowNodeMainConfig(
  type: FlowNodeType,
  config: Record<string, unknown> | undefined,
  notes?: string
): Array<{ key: string; value: string }> {
  const c = config ?? {}
  const def = getFlowBlock(type)
  if (def?.configEntries) {
    const entries = def.configEntries(c)
    if (type === 'note' && entries.length === 0 && notes) {
      return [{ key: 'text', value: notes }]
    }
    return entries
  }
  if (type === 'note' && notes) {
    return [{ key: 'text', value: notes }]
  }
  return flowNodeConfigEntries(c).slice(0, 6)
}

/** One-line canvas summary from node config (inspector remains source of truth). */
export function flowNodeSummary(
  type: FlowNodeType,
  config: Record<string, unknown> | undefined,
  notes?: string
): string {
  const c = config ?? {}
  const def = getFlowBlock(type)
  if (def?.summary) {
    const s = def.summary(c)
    if (s) return s
    if (type === 'note') return (notes ?? '').replace(/\s+/g, ' ').trim().slice(0, 72)
    return s
  }
  if (type === 'note') return (notes ?? '').replace(/\s+/g, ' ').trim().slice(0, 72)
  return ''
}
