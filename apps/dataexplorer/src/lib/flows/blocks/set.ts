import { Variable } from 'lucide-react'
import { wrapSingleOutput } from '../ports'
import type { SetConfig } from '../types'
import { asConfig, asString, truncateSummary, tryParseJson } from './helpers'
import { standardInOutPorts } from './registry'
import type { FlowBlockDefinition } from './types'

export const setBlock: FlowBlockDefinition = {
  type: 'set',
  category: 'logic',
  defaultConfig: () => ({}),
  defaultPorts: standardInOutPorts,
  icon: Variable,
  accent: {
    bar: 'bg-violet-500',
    chip: 'border-violet-500/40 bg-violet-500/15 text-violet-700 dark:text-violet-400',
  },
  labelKey: 'flows.nodes.set.label',
  useCaseKey: 'flows.nodes.set.useCase',
  docKey: 'flows.nodes.set.doc',
  summary: (config) => {
    if (config.value !== undefined) return truncateSummary(asString(config.value))
    const assignments = config.assignments
    if (Array.isArray(assignments) && assignments.length) {
      return truncateSummary(`${assignments.length} assignment(s)`)
    }
    return ''
  },
  execute: async (node, ctx) => {
    const cfg = asConfig<SetConfig>(node)
    if (cfg.assignments?.length) {
      for (const a of cfg.assignments) {
        ctx.vars[a.key] = ctx.resolveStr(a.value)
      }
    }
    const value =
      cfg.value !== undefined
        ? typeof cfg.value === 'string'
          ? tryParseJson(ctx.resolveStr(cfg.value))
          : cfg.value
        : { ...ctx.vars }
    return { kind: 'output', result: wrapSingleOutput(node, value, ctx.ports) }
  },
}
