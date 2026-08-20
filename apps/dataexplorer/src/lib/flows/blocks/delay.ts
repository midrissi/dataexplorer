import { Clock } from 'lucide-react'
import { wrapSingleOutput } from '../ports'
import type { DelayConfig } from '../types'
import { asConfig, asString, interruptibleDelay, truncateSummary } from './helpers'
import { standardInOutPorts } from './registry'
import type { FlowBlockDefinition } from './types'

export const delayBlock: FlowBlockDefinition = {
  type: 'delay',
  category: 'logic',
  defaultConfig: () => ({ ms: 500 }),
  defaultPorts: standardInOutPorts,
  icon: Clock,
  accent: {
    bar: 'bg-muted-foreground',
    chip: 'border-border bg-muted/40 text-muted-foreground',
  },
  labelKey: 'flows.nodes.delay.label',
  useCaseKey: 'flows.nodes.delay.useCase',
  docKey: 'flows.nodes.delay.doc',
  summary: (config) => {
    const ms = asString(config.ms)
    return ms ? truncateSummary(`${ms}ms`) : ''
  },
  configEntries: (config) => {
    const ms = asString(config.ms).trim()
    return ms ? [{ key: 'ms', value: ms }] : []
  },
  execute: async (node, ctx) => {
    const cfg = asConfig<DelayConfig>(node)
    const msRaw = typeof cfg.ms === 'string' ? ctx.resolveStr(cfg.ms) : String(cfg.ms ?? 0)
    const ms = Math.max(0, Number(msRaw) || 0)
    await interruptibleDelay(ms, ctx.host.control)
    return { kind: 'output', result: wrapSingleOutput(node, { delayedMs: ms }, ctx.ports) }
  },
}
