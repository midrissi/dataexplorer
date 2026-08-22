/** Source blocks: inject a payload, tick on an interval, or emit the current time. */

import { CalendarClock, TimerReset, Zap } from 'lucide-react'
import { Subscription } from 'rxjs'
import { wrapSingleOutput } from '../ports'
import type { InjectConfig, IntervalConfig, TimestampConfig, TimestampFormat } from '../types'
import {
  asConfig,
  asString,
  interruptibleDelay,
  parseNumber,
  truncateSummary,
  tryParseJson,
} from './helpers'
import { asPayloadType } from './inject-argument'
import { sourceOutPorts } from './registry'
import type { FlowBlockDefinition, FlowBlockStreamCtx } from './types'

const INPUT_ACCENT = {
  bar: 'bg-cyan-500',
  chip: 'border-cyan-500/40 bg-cyan-500/15 text-cyan-700 dark:text-cyan-400',
} as const

function asTimestampFormat(value: unknown): TimestampFormat {
  const raw = asString(value).trim()
  if (raw === 'unix' || raw === 'iso') return raw
  return 'epoch'
}

function truthyString(raw: string): boolean {
  const s = raw.trim().toLowerCase()
  return s === 'true' || s === '1' || s === 'yes' || s === 'on'
}

/** Build the inject payload from config (templates already resolved via `resolveStr`). */
export function resolveInjectPayload(
  config: Record<string, unknown>,
  resolveStr: (s: string) => string
): unknown {
  const type = asPayloadType(config.payloadType)
  if (type === 'timestamp') return Date.now()
  const raw = resolveStr(asString(config.payload))
  if (type === 'number') return parseNumber(raw, 0)
  if (type === 'boolean') return raw.trim() === '' ? true : truthyString(raw)
  if (type === 'json') return tryParseJson(raw)
  if (type === 'date') return raw.trim()
  return raw
}

export function formatTimestamp(format: TimestampFormat, at = Date.now()): number | string {
  if (format === 'iso') return new Date(at).toISOString()
  if (format === 'unix') return Math.floor(at / 1000)
  return at
}

export type IntervalTick = {
  counter: number
  /** Unix milliseconds at emit time. */
  timestamp: number
}

export function intervalTick(counter: number, at = Date.now()): IntervalTick {
  return { counter, timestamp: at }
}

export const injectBlock: FlowBlockDefinition = {
  type: 'inject',
  category: 'inputs',
  defaultConfig: () => ({ payloadType: 'string', payload: '', delayMs: 0 }),
  defaultPorts: sourceOutPorts,
  icon: Zap,
  accent: INPUT_ACCENT,
  labelKey: 'flows.nodes.inject.label',
  useCaseKey: 'flows.nodes.inject.useCase',
  docKey: 'flows.nodes.inject.doc',
  summary: (config) => {
    const type = asPayloadType(config.payloadType)
    if (type === 'timestamp') return 'timestamp'
    const payload = asString(config.payload).trim()
    return payload ? truncateSummary(`${type}: ${payload}`) : type
  },
  configEntries: (config) => {
    const type = asPayloadType(config.payloadType)
    const entries: Array<{ key: string; value: string }> = [{ key: 'type', value: type }]
    if (type !== 'timestamp') {
      const payload = asString(config.payload).trim()
      if (payload) entries.push({ key: 'payload', value: payload })
    }
    const delayMs = asString(config.delayMs).trim()
    if (delayMs && delayMs !== '0') entries.push({ key: 'delayMs', value: delayMs })
    return entries
  },
  execute: async (node, ctx) => {
    const cfg = asConfig<InjectConfig>(node)
    const delayRaw =
      typeof cfg.delayMs === 'string' ? ctx.resolveStr(cfg.delayMs) : (cfg.delayMs ?? 0)
    const delayMs = Math.max(0, parseNumber(delayRaw, 0))
    if (delayMs > 0) await interruptibleDelay(delayMs, ctx.host.control)
    const value = resolveInjectPayload(node.data.config, ctx.resolveStr)
    return { kind: 'output', result: wrapSingleOutput(node, value, ctx.ports) }
  },
}

export const intervalBlock: FlowBlockDefinition = {
  type: 'interval',
  category: 'inputs',
  defaultConfig: () => ({ ms: 1000, count: 0, immediate: false }),
  defaultPorts: sourceOutPorts,
  icon: TimerReset,
  accent: INPUT_ACCENT,
  labelKey: 'flows.nodes.interval.label',
  useCaseKey: 'flows.nodes.interval.useCase',
  docKey: 'flows.nodes.interval.doc',
  summary: (config) => {
    const ms = asString(config.ms).trim() || '1000'
    const count = parseNumber(config.count, 0)
    return count > 0 ? `every ${ms}ms × ${count}` : `every ${ms}ms`
  },
  configEntries: (config) => {
    const entries: Array<{ key: string; value: string }> = [
      { key: 'ms', value: asString(config.ms).trim() || '1000' },
    ]
    const count = asString(config.count).trim()
    if (count) entries.push({ key: 'count', value: count })
    if (config.immediate === true) entries.push({ key: 'immediate', value: 'true' })
    return entries
  },
  /**
   * Long-running source: emit `{ counter, timestamp }` until count is reached or the run stops.
   * Yields once so the rest of the graph can subscribe before the first tick.
   */
  run: (node, ctx) => runInterval(node.data.config, ctx),
}

function runInterval(config: Record<string, unknown>, ctx: FlowBlockStreamCtx): Subscription {
  const cfg = config as IntervalConfig
  const sub = new Subscription()
  let cancelled = false
  sub.add(() => {
    cancelled = true
  })

  const loop = async () => {
    // Let remaining nodes subscribe (this `run` is invoked mid wiring loop).
    await Promise.resolve()
    if (cancelled || ctx.host.control.isStopRequested()) {
      ctx.complete()
      return
    }

    const msRaw = typeof cfg.ms === 'string' ? ctx.resolveStr(cfg.ms) : (cfg.ms ?? 1000)
    const ms = Math.max(0, parseNumber(msRaw, 1000))
    const countRaw = typeof cfg.count === 'string' ? ctx.resolveStr(cfg.count) : (cfg.count ?? 0)
    const count = Math.max(0, Math.floor(parseNumber(countRaw, 0)))
    const immediate = cfg.immediate === true

    let i = 0
    if (!immediate) await interruptibleDelay(ms, ctx.host.control)

    while (!cancelled && !ctx.host.control.isStopRequested()) {
      const gate = ctx.onBeforeExecute
        ? await ctx.onBeforeExecute()
        : await ctx.host.control.waitIfPaused()
      if (gate === 'stop' || cancelled) break
      ctx.emit('stdout', intervalTick(i))
      i += 1
      if (count > 0 && i >= count) break
      await interruptibleDelay(ms, ctx.host.control)
    }
    ctx.complete()
  }

  void loop().catch((err) => {
    const message = err instanceof Error ? err.message : String(err)
    if (message !== '__FLOW_STOPPED__') {
      ctx.log('error', message, null)
    }
    ctx.complete()
  })

  return sub
}

export const timestampBlock: FlowBlockDefinition = {
  type: 'timestamp',
  category: 'inputs',
  defaultConfig: () => ({ format: 'epoch' }),
  defaultPorts: sourceOutPorts,
  icon: CalendarClock,
  accent: INPUT_ACCENT,
  labelKey: 'flows.nodes.timestamp.label',
  useCaseKey: 'flows.nodes.timestamp.useCase',
  docKey: 'flows.nodes.timestamp.doc',
  summary: (config) => asTimestampFormat(config.format),
  configEntries: (config) => [{ key: 'format', value: asTimestampFormat(config.format) }],
  execute: async (node, ctx) => {
    const cfg = asConfig<TimestampConfig>(node)
    const value = formatTimestamp(asTimestampFormat(cfg.format))
    return { kind: 'output', result: wrapSingleOutput(node, value, ctx.ports) }
  },
}

export const INPUT_BLOCKS: FlowBlockDefinition[] = [injectBlock, intervalBlock, timestampBlock]
