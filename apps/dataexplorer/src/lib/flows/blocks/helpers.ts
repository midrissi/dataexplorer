/** Shared helpers for block execute handlers (avoid circular imports with runner). */

import { resolveEnvTemplates } from '~/lib/env/resolve'
import type { FlowBlockHost } from './types'

export function tryParseJson(text: string): unknown {
  const t = text.trim()
  if (!t) return ''
  try {
    return JSON.parse(t)
  } catch {
    return text
  }
}

export function asConfig<T>(node: { data: { config: Record<string, unknown> } }): T {
  return node.data.config as T
}

export async function interruptibleDelay(
  ms: number,
  control: FlowBlockHost['control']
): Promise<void> {
  const step = 50
  let left = ms
  while (left > 0) {
    if (control.isStopRequested()) {
      throw new Error('__FLOW_STOPPED__')
    }
    const gate = await control.waitIfPaused()
    if (gate === 'stop') throw new Error('__FLOW_STOPPED__')
    const chunk = Math.min(step, left)
    await new Promise<void>((resolve) => {
      setTimeout(resolve, chunk)
    })
    left -= chunk
  }
}

export function truncateSummary(text: string, max = 72): string {
  const t = text.replace(/\s+/g, ' ').trim()
  if (t.length <= max) return t
  return `${t.slice(0, max - 1)}…`
}

export function asString(value: unknown): string {
  return typeof value === 'string' ? value : value == null ? '' : String(value)
}

/** Coerce config numbers (string templates already resolved by the caller). */
export function parseNumber(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

/**
 * Turn a wire value into a list to iterate (arrays, or REST query `{ entities }`).
 * Returns null when the value is not a collection (caller should fall back to config).
 */
export function coerceToIterable(value: unknown): unknown[] | null {
  if (value == null) return null
  if (Array.isArray(value)) return value
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>
    if (Array.isArray(obj.entities)) return obj.entities
    const stdout = obj.stdout
    if (stdout && typeof stdout === 'object' && !Array.isArray(stdout)) {
      const nested = (stdout as Record<string, unknown>).entities
      if (Array.isArray(nested)) return nested
    }
    if (Array.isArray(obj.output)) {
      const first = obj.output[0]
      if (Array.isArray(first)) return first
      if (first && typeof first === 'object') {
        const ents = (first as Record<string, unknown>).entities
        if (Array.isArray(ents)) return ents
      }
    }
  }
  return null
}

/**
 * Repeat count for create/generate. Templates are resolved first so
 * `{{$faker.number.int | min:1 | max:20}}` can produce a random amount.
 */
export function resolveRepeatCount(
  raw: number | string | undefined,
  resolveStr: (s: string) => string,
  fallback = 1
): number {
  let resolved: unknown = typeof raw === 'string' ? resolveStr(raw).trim() : raw
  if (typeof resolved === 'string' && resolved.includes('{{')) {
    resolved = resolveEnvTemplates(resolved, {}).text.trim()
  }
  if (resolved === '' || resolved == null) return fallback
  const n = typeof resolved === 'number' ? resolved : Number(resolved)
  if (!Number.isFinite(n)) return fallback
  return Math.max(1, Math.floor(n))
}
