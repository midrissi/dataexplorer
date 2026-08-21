import { Timer } from 'lucide-react'
import { wrapSingleOutput } from '../ports'
import { buildTimingReport } from '../timing'
import type { TimingConfig } from '../types'
import { asConfig, asString, truncateSummary } from './helpers'
import { standardInOutPorts } from './registry'
import type { FlowBlockDefinition } from './types'

export const timingBlock: FlowBlockDefinition = {
  type: 'timing',
  category: 'misc',
  defaultConfig: () => ({
    title: 'Timeline',
    level: 'info',
    sort: 'order',
    includePending: false,
  }),
  defaultPorts: standardInOutPorts,
  icon: Timer,
  accent: {
    bar: 'bg-amber-500',
    chip: 'border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300',
  },
  labelKey: 'flows.nodes.timing.label',
  useCaseKey: 'flows.nodes.timing.useCase',
  docKey: 'flows.nodes.timing.doc',
  summary: (config) => {
    const title = asString(config.title).trim()
    const sort = asString(config.sort).trim()
    return truncateSummary([title || 'Timeline', sort].filter(Boolean).join(' · '))
  },
  configEntries: (config) => {
    const entries: Array<{ key: string; value: string }> = []
    const title = asString(config.title).trim()
    if (title) entries.push({ key: 'title', value: title })
    const sort = asString(config.sort).trim()
    if (sort) entries.push({ key: 'sort', value: sort })
    if (config.includePending === true) entries.push({ key: 'includePending', value: 'true' })
    return entries
  },
  execute: async (node, ctx) => {
    const cfg = asConfig<TimingConfig>(node)
    const snapshot = ctx.getTimingSnapshot?.()
    if (!snapshot) {
      ctx.log('warn', 'Timing is unavailable in this runner', node.id)
      return {
        kind: 'output',
        result: wrapSingleOutput(node, ctx.ports.inputs.in ?? ctx.ports.input[0], ctx.ports),
      }
    }

    const report = buildTimingReport(snapshot, {
      title: cfg.title ? ctx.resolveStr(cfg.title) : 'Timeline',
      includePending: cfg.includePending === true,
      sort: cfg.sort === 'duration' || cfg.sort === 'name' ? cfg.sort : 'order',
    })

    const level =
      cfg.level === 'warn' || cfg.level === 'error' || cfg.level === 'debug' ? cfg.level : 'info'
    const { logData } = report
    ctx.log(level, `${logData.title} · ${logData.totalLabel}`, node.id, logData)

    // Pass through inbound so the block can sit mid-flow without breaking the chain.
    const passthrough = ctx.ports.inputs.in ?? ctx.ports.input[0] ?? report
    return {
      kind: 'output',
      result: wrapSingleOutput(node, passthrough, ctx.ports),
    }
  },
}
