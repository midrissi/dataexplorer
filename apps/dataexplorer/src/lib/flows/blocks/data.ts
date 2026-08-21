import { Eraser, List, type LucideIcon, Pencil, PlusCircle, Sparkles } from 'lucide-react'
import { wrapSingleOutput } from '../ports'
import { resolvePurgeDataClasses, resolvePurgeMode } from '../purge-config'
import type { CreateConfig, PurgeConfig, QueryConfig, UpdateConfig } from '../types'
import { asConfig, asString, truncateSummary, tryParseJson } from './helpers'
import { standardInOutPorts } from './registry'
import type { FlowBlockAccent, FlowBlockDefinition } from './types'

const dataAccent: FlowBlockAccent = {
  bar: 'bg-emerald-500',
  chip: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
}

function dataClassSummary(config: Record<string, unknown>): string {
  return truncateSummary(asString(config.dataClass))
}

function dataClassEntries(config: Record<string, unknown>): Array<{ key: string; value: string }> {
  const dataClass = asString(config.dataClass).trim()
  return dataClass ? [{ key: 'dataClass', value: dataClass }] : []
}

function makeDataBlock(args: {
  type: string
  icon: LucideIcon
  accent?: FlowBlockAccent
  defaultConfig: () => Record<string, unknown>
  execute: FlowBlockDefinition['execute']
}): FlowBlockDefinition {
  return {
    type: args.type,
    category: 'data',
    defaultConfig: args.defaultConfig,
    defaultPorts: standardInOutPorts,
    icon: args.icon,
    accent: args.accent ?? dataAccent,
    labelKey: `flows.nodes.${args.type}.label`,
    useCaseKey: `flows.nodes.${args.type}.useCase`,
    docKey: `flows.nodes.${args.type}.doc`,
    summary: dataClassSummary,
    configEntries: dataClassEntries,
    execute: args.execute,
  }
}

export const createBlock = makeDataBlock({
  type: 'create',
  icon: PlusCircle,
  defaultConfig: () => ({ dataClass: '', fields: {}, count: 1 }),
  execute: async (node, ctx) => {
    const cfg = asConfig<CreateConfig>(node)
    const fields: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(cfg.fields ?? {})) {
      fields[k] = typeof v === 'string' ? tryParseJson(ctx.resolveStr(v)) : v
    }
    const count =
      typeof cfg.count === 'string' ? Number(ctx.resolveStr(cfg.count)) || 1 : (cfg.count ?? 1)
    const res = await ctx.host.invokeIo({
      kind: 'create',
      payload: { dataClass: cfg.dataClass, fields, count },
    })
    if (!res.ok) throw new Error(res.error ?? 'Create failed')
    return { kind: 'output', result: wrapSingleOutput(node, res.result, ctx.ports) }
  },
})

export const generateBlock = makeDataBlock({
  type: 'generate',
  icon: Sparkles,
  defaultConfig: () => ({ dataClass: '', fields: {}, count: 10 }),
  execute: async (node, ctx) => {
    const cfg = asConfig<CreateConfig>(node)
    const fields: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(cfg.fields ?? {})) {
      fields[k] = typeof v === 'string' ? tryParseJson(ctx.resolveStr(v)) : v
    }
    const count =
      typeof cfg.count === 'string' ? Number(ctx.resolveStr(cfg.count)) || 1 : (cfg.count ?? 1)
    const res = await ctx.host.invokeIo({
      kind: 'create',
      payload: { dataClass: cfg.dataClass, fields, count },
    })
    if (!res.ok) throw new Error(res.error ?? 'Create failed')
    return { kind: 'output', result: wrapSingleOutput(node, res.result, ctx.ports) }
  },
})

export const updateBlock = makeDataBlock({
  type: 'update',
  icon: Pencil,
  accent: {
    bar: 'bg-teal-500',
    chip: 'border-teal-500/40 bg-teal-500/15 text-teal-700 dark:text-teal-400',
  },
  defaultConfig: () => ({ dataClass: '', key: '', fields: {} }),
  execute: async (node, ctx) => {
    const cfg = asConfig<UpdateConfig>(node)
    const fields: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(cfg.fields ?? {})) {
      fields[k] = typeof v === 'string' ? tryParseJson(ctx.resolveStr(v)) : v
    }
    const key = typeof cfg.key === 'string' ? ctx.resolveStr(cfg.key) : (cfg.key ?? '')
    const res = await ctx.host.invokeIo({
      kind: 'update',
      payload: { dataClass: cfg.dataClass, key, fields },
    })
    if (!res.ok) throw new Error(res.error ?? 'Update failed')
    return { kind: 'output', result: wrapSingleOutput(node, res.result, ctx.ports) }
  },
})

export const queryBlock = makeDataBlock({
  type: 'query',
  icon: List,
  accent: {
    bar: 'bg-teal-500',
    chip: 'border-teal-500/40 bg-teal-500/15 text-teal-700 dark:text-teal-400',
  },
  defaultConfig: () => ({ dataClass: '', filter: '', top: 100 }),
  execute: async (node, ctx) => {
    const cfg = asConfig<QueryConfig>(node)
    const res = await ctx.host.invokeIo({
      kind: 'query',
      payload: {
        dataClass: cfg.dataClass,
        filter: cfg.filter ? ctx.resolveStr(cfg.filter) : '',
        top:
          typeof cfg.top === 'string' ? Number(ctx.resolveStr(cfg.top)) || 100 : (cfg.top ?? 100),
      },
    })
    if (!res.ok) throw new Error(res.error ?? 'Query failed')
    return { kind: 'output', result: wrapSingleOutput(node, res.result, ctx.ports) }
  },
})

export const purgeBlock: FlowBlockDefinition = {
  type: 'purge',
  category: 'data',
  defaultConfig: () => ({
    mode: 'query',
    dataClasses: [],
    dataClass: '',
    filter: '',
    entitySetId: '',
  }),
  defaultPorts: standardInOutPorts,
  icon: Eraser,
  accent: {
    bar: 'bg-destructive',
    chip: 'border-destructive/40 bg-destructive/10 text-destructive',
  },
  labelKey: 'flows.nodes.purge.label',
  useCaseKey: 'flows.nodes.purge.useCase',
  docKey: 'flows.nodes.purge.doc',
  summary: (config) => {
    const cfg = config as PurgeConfig
    const classes = resolvePurgeDataClasses(cfg)
    const mode = resolvePurgeMode(cfg)
    const label =
      classes.length === 0
        ? ''
        : classes.length === 1
          ? classes[0]!
          : `${classes.length} dataclasses`
    return truncateSummary(label ? `${mode}: ${label}` : mode)
  },
  configEntries: (config) => {
    const cfg = config as PurgeConfig
    const mode = resolvePurgeMode(cfg)
    const classes = resolvePurgeDataClasses(cfg)
    const entries: Array<{ key: string; value: string }> = [{ key: 'mode', value: mode }]
    if (classes.length) entries.push({ key: 'dataClass', value: classes.join(', ') })
    if (mode === 'query' && cfg.filter?.trim()) {
      entries.push({ key: 'filter', value: String(cfg.filter) })
    }
    if (mode === 'entitySet' && cfg.entitySetId?.trim()) {
      entries.push({ key: 'entitySetId', value: String(cfg.entitySetId) })
    }
    return entries
  },
  execute: async (node, ctx) => {
    const cfg = asConfig<PurgeConfig>(node)
    const mode = resolvePurgeMode(cfg)
    const dataClasses = resolvePurgeDataClasses(cfg)
    const filter = cfg.filter ? ctx.resolveStr(cfg.filter) : ''
    const entitySetId = cfg.entitySetId ? ctx.resolveStr(cfg.entitySetId) : ''
    const res = await ctx.host.invokeIo({
      kind: 'purge',
      payload: { mode, dataClasses, filter, entitySetId },
    })
    if (!res.ok) throw new Error(res.error ?? 'Purge failed')
    return { kind: 'output', result: wrapSingleOutput(node, res.result, ctx.ports) }
  },
}
