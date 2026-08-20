/** Shared helpers for block execute handlers (avoid circular imports with runner). */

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
