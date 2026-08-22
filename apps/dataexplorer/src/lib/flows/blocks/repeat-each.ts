import { Repeat2 } from 'lucide-react'
import { repeatEachItems } from '../generate-rows'
import { wrapSingleOutput } from '../ports'
import type { RepeatEachConfig } from '../types'
import { asConfig, coerceToIterable, resolveRepeatCount, truncateSummary } from './helpers'
import { standardInOutPorts } from './registry'
import type { FlowBlockDefinition } from './types'

export const repeatEachBlock: FlowBlockDefinition = {
  type: 'repeatEach',
  category: 'logic',
  defaultConfig: () => ({ count: '{{$faker.number.int | between:10,50}}' }),
  defaultPorts: standardInOutPorts,
  icon: Repeat2,
  accent: {
    bar: 'bg-violet-500',
    chip: 'border-violet-500/40 bg-violet-500/15 text-violet-700 dark:text-violet-400',
  },
  labelKey: 'flows.nodes.repeatEach.label',
  useCaseKey: 'flows.nodes.repeatEach.useCase',
  docKey: 'flows.nodes.repeatEach.doc',
  summary: (config) => truncateSummary(String(config.count ?? '')),
  execute: async (node, ctx) => {
    const cfg = asConfig<RepeatEachConfig>(node)
    const inbound = ctx.ports.inputs.in ?? ctx.ports.input[0]
    const items = coerceToIterable(inbound) ?? (Array.isArray(inbound) ? inbound : [])
    const out = repeatEachItems(items, () => resolveRepeatCount(cfg.count, ctx.resolveStr, 1))
    return { kind: 'output', result: wrapSingleOutput(node, out, ctx.ports) }
  },
}
