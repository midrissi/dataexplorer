import { Repeat } from 'lucide-react'
import { buildForLoopResult, isNodeResult } from '../ports'
import { getPath } from '../templates'
import type { FlowNodeResult, ForConfig } from '../types'
import { asConfig, asString, truncateSummary } from './helpers'
import type { FlowBlockDefinition } from './types'

export const forBlock: FlowBlockDefinition = {
  type: 'for',
  category: 'logic',
  defaultConfig: () => ({ source: '3' }),
  defaultPorts: () => ({
    inputs: [{ name: 'in' }],
    outputs: [{ name: 'item' }, { name: 'index' }, { name: 'items' }, { name: 'done' }],
  }),
  icon: Repeat,
  accent: {
    bar: 'bg-cyan-500',
    chip: 'border-cyan-500/40 bg-cyan-500/15 text-cyan-700 dark:text-cyan-400',
  },
  labelKey: 'flows.nodes.for.label',
  useCaseKey: 'flows.nodes.for.useCase',
  docKey: 'flows.nodes.for.doc',
  summary: (config) => truncateSummary(asString(config.source)),
  configEntries: (config) => {
    const source = asString(config.source).trim()
    return source ? [{ key: 'source', value: source }] : []
  },
  execute: async (node, ctx) => {
    const cfg = asConfig<ForConfig>(node)
    const source = cfg.source ?? ''
    const resolved = ctx.resolveStr(source)
    let items: unknown[] = []
    const fromPath = getPath(
      { vars: ctx.vars, nodes: ctx.nodeOutputs, item: ctx.currentItem },
      source.replace(/^\{\{|\}\}$/g, '').trim()
    )
    if (Array.isArray(fromPath)) {
      items = fromPath
    } else if (isNodeResult(ctx.nodeOutputs[source])) {
      const r = ctx.nodeOutputs[source] as FlowNodeResult
      items = Array.isArray(r.stdout)
        ? (r.stdout as unknown[])
        : Array.isArray(r.output[0])
          ? (r.output[0] as unknown[])
          : []
    } else if (Array.isArray(ctx.nodeOutputs[source])) {
      items = ctx.nodeOutputs[source] as unknown[]
    } else {
      const n = Number(resolved)
      if (Number.isFinite(n) && n >= 0) {
        items = Array.from({ length: Math.floor(n) }, (_, i) => i)
      } else {
        try {
          const parsed = JSON.parse(resolved)
          items = Array.isArray(parsed) ? parsed : [parsed]
        } catch {
          items = resolved ? [resolved] : []
        }
      }
    }
    return {
      kind: 'for',
      items,
      result: buildForLoopResult(node, ctx.ports, { index: 0, items }),
    }
  },
}
