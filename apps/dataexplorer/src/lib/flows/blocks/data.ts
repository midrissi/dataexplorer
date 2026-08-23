import { Eraser, List, type LucideIcon, Pencil, PlusCircle, Sparkles } from 'lucide-react'
import { CREATE_ENTITIES_BATCH_SIZE } from '~/lib/api/constants'
import { buildGenerateEntities, prepareGenerateFields, resolveZipValues } from '../generate-rows'
import { wrapMultiOutput, wrapSingleOutput } from '../ports'
import { resolvePurgeDataClasses, resolvePurgeMode } from '../purge-config'
import { resolveQueryItems } from '../query-config'
import { getPath } from '../templates'
import type {
  CreateConfig,
  GenerateZipSpec,
  PurgeConfig,
  QueryConfig,
  UpdateConfig,
} from '../types'
import { asConfig, asString, resolveRepeatCount, truncateSummary, tryParseJson } from './helpers'
import { standardInOutPorts } from './registry'
import type { FlowBlockAccent, FlowBlockDefinition, FlowBlockExecCtx } from './types'

const dataAccent: FlowBlockAccent = {
  bar: 'bg-emerald-500',
  chip: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
}

function dataClassSummary(config: Record<string, unknown>): string {
  return truncateSummary(asString(config.dataClass))
}

function dataClassEntries(config: Record<string, unknown>): Array<{ key: string; value: string }> {
  const entries: Array<{ key: string; value: string }> = []
  const dataClass = asString(config.dataClass).trim()
  if (dataClass) entries.push({ key: 'dataClass', value: dataClass })
  if (config.count != null && config.count !== '') {
    entries.push({ key: 'count', value: String(config.count) })
  }
  if (Array.isArray(config.zip) && config.zip.length > 0) {
    entries.push({ key: 'zip', value: String(config.zip.length) })
  }
  return entries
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

function resolveCreateEntities(
  cfg: CreateConfig,
  ctx: {
    resolveStr: (s: string) => string
    evaluateBindings: () => Record<string, unknown>
    ports: { input: unknown[]; inputs: Record<string, unknown> }
  }
): Record<string, unknown>[] | null {
  const raw = cfg.entities
  if (raw == null) return null
  if (Array.isArray(raw)) {
    return raw.filter(
      (row): row is Record<string, unknown> =>
        row != null && typeof row === 'object' && !Array.isArray(row)
    )
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim()
    // Prefer path resolution so large arrays are not lost via JSON stringify.
    const pathOnly = /^\{\{\s*([\w.[\]]+)\s*\}\}$/.exec(trimmed)
    if (pathOnly?.[1]) {
      const bindings = ctx.evaluateBindings()
      const root = {
        ...bindings,
        input: ctx.ports.input,
        inputs: ctx.ports.inputs,
      }
      const fromPath = getPath(root, pathOnly[1])
      if (Array.isArray(fromPath)) {
        return fromPath.filter(
          (row): row is Record<string, unknown> =>
            row != null && typeof row === 'object' && !Array.isArray(row)
        )
      }
    }
    const parsed = tryParseJson(ctx.resolveStr(raw))
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (row): row is Record<string, unknown> =>
          row != null && typeof row === 'object' && !Array.isArray(row)
      )
    }
  }
  return null
}

function zipSpecsFromConfig(cfg: CreateConfig): GenerateZipSpec[] {
  if (!Array.isArray(cfg.zip)) return []
  return cfg.zip.filter(
    (row): row is GenerateZipSpec =>
      row != null &&
      typeof row === 'object' &&
      typeof row.field === 'string' &&
      typeof row.from === 'string' &&
      row.field.trim() !== '' &&
      row.from.trim() !== ''
  )
}

function buildCreateManyEntities(
  cfg: CreateConfig,
  ctx: {
    resolveStr: (s: string) => string
    evaluateBindings: () => Record<string, unknown>
    ports: { input: unknown[]; inputs: Record<string, unknown> }
  },
  defaultCount: number
): Record<string, unknown>[] {
  const explicit = resolveCreateEntities(cfg, ctx)
  if (explicit) return explicit
  const fields = prepareGenerateFields(cfg.fields, ctx.resolveStr)
  const root = {
    ...ctx.evaluateBindings(),
    input: ctx.ports.input,
    inputs: ctx.ports.inputs,
  }
  const zipCols = zipSpecsFromConfig(cfg).map((spec) => resolveZipValues(spec, root))
  if (zipCols.length > 0) {
    const len = zipCols[0]?.values.length ?? 0
    if (len === 0 || zipCols.some((col) => col.values.length !== len)) {
      throw new Error('generate zip columns must be the same non-empty length')
    }
    return buildGenerateEntities(fields, len, zipCols)
  }
  const count = resolveRepeatCount(cfg.count, ctx.resolveStr, defaultCount)
  return buildGenerateEntities(fields, count, [])
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === 'object' && !Array.isArray(value)
}

async function invokeCreateEntities(
  ctx: FlowBlockExecCtx,
  dataClass: string,
  entities: Record<string, unknown>[]
): Promise<unknown> {
  const host = ctx.host
  if (entities.length <= CREATE_ENTITIES_BATCH_SIZE) {
    const res = await host.invokeIo({
      kind: 'create',
      payload: { dataClass, entities },
    })
    if (!res.ok) throw new Error(res.error ?? 'Create failed')
    return res.result
  }
  const merged: Record<string, unknown>[] = []
  let last: Record<string, unknown> | null = null
  for (let offset = 0; offset < entities.length; offset += CREATE_ENTITIES_BATCH_SIZE) {
    const slice = entities.slice(offset, offset + CREATE_ENTITIES_BATCH_SIZE)
    const res = await host.invokeIo({
      kind: 'create',
      payload: { dataClass, entities: slice },
    })
    if (!res.ok) throw new Error(res.error ?? 'Create failed')
    if (isPlainRecord(res.result)) {
      last = res.result
      const rows = Array.isArray(res.result.entities) ? res.result.entities : []
      for (const row of rows) {
        if (isPlainRecord(row)) merged.push(row)
      }
    }
  }
  if (!last) return { dataclass: dataClass, created: true, count: 0, entities: [] }
  return { ...last, entities: merged, count: merged.length }
}

async function executeCreateOrGenerate(
  node: Parameters<NonNullable<FlowBlockDefinition['execute']>>[0],
  ctx: FlowBlockExecCtx,
  defaultCount: number
) {
  const cfg = asConfig<CreateConfig>(node)
  const explicit = resolveCreateEntities(cfg, ctx)
  const zipCols = zipSpecsFromConfig(cfg)
  if (explicit || zipCols.length > 0) {
    const entities = buildCreateManyEntities(cfg, ctx, defaultCount)
    const result = await invokeCreateEntities(ctx, cfg.dataClass, entities)
    return { kind: 'output' as const, result: wrapSingleOutput(node, result, ctx.ports) }
  }
  const fields = prepareGenerateFields(cfg.fields, ctx.resolveStr)
  const count = resolveRepeatCount(cfg.count, ctx.resolveStr, defaultCount)
  const res = await ctx.host.invokeIo({
    kind: 'create',
    payload: { dataClass: cfg.dataClass, fields, count },
  })
  if (!res.ok) throw new Error(res.error ?? 'Create failed')
  return { kind: 'output' as const, result: wrapSingleOutput(node, res.result, ctx.ports) }
}

export const createBlock = makeDataBlock({
  type: 'create',
  icon: PlusCircle,
  defaultConfig: () => ({ dataClass: '', fields: {}, count: 1 }),
  execute: async (node, ctx) => executeCreateOrGenerate(node, ctx, 1),
})

export const generateBlock = makeDataBlock({
  type: 'generate',
  icon: Sparkles,
  defaultConfig: () => ({ dataClass: '', fields: {}, count: 10, zip: [] }),
  execute: async (node, ctx) => executeCreateOrGenerate(node, ctx, 10),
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

export const queryBlock: FlowBlockDefinition = {
  type: 'query',
  category: 'data',
  portsMode: 'fixed',
  defaultConfig: () => ({
    queries: [{ port: '', dataClass: '', filter: '', top: 100 }],
    filter: '',
    top: 100,
  }),
  defaultPorts: standardInOutPorts,
  icon: List,
  accent: {
    bar: 'bg-teal-500',
    chip: 'border-teal-500/40 bg-teal-500/15 text-teal-700 dark:text-teal-400',
  },
  labelKey: 'flows.nodes.query.label',
  useCaseKey: 'flows.nodes.query.useCase',
  docKey: 'flows.nodes.query.doc',
  summary: (config) => {
    const queries = resolveQueryItems(config as QueryConfig)
    if (queries.length > 1) return truncateSummary(`${queries.length} lists`)
    return truncateSummary(queries[0]?.dataClass ?? asString(config.dataClass))
  },
  configEntries: (config) => {
    const queries = resolveQueryItems(config as QueryConfig)
    if (queries.length === 0) return []
    if (queries.length === 1) {
      const q = queries[0]
      return q?.dataClass ? [{ key: 'dataClass', value: q.dataClass }] : []
    }
    return [
      {
        key: 'dataClass',
        value: queries.map((q) => q.port || q.dataClass).join(', '),
      },
    ]
  },
  execute: async (node, ctx) => {
    const cfg = asConfig<QueryConfig>(node)
    const queries = resolveQueryItems(cfg)
    if (queries.length === 0) throw new Error('query requires at least one dataclass')

    const results = await Promise.all(
      queries.map(async (item) => {
        const dataClass = ctx.resolveStr(item.dataClass).trim()
        if (!dataClass) throw new Error('query item requires dataClass')
        const top =
          typeof item.top === 'string' ? Number(ctx.resolveStr(item.top)) || 100 : (item.top ?? 100)
        const res = await ctx.host.invokeIo({
          kind: 'query',
          payload: {
            dataClass,
            filter: item.filter ? ctx.resolveStr(item.filter) : '',
            top,
          },
        })
        if (!res.ok) throw new Error(res.error ?? `Query failed (${dataClass})`)
        return { port: item.port || dataClass, result: res.result }
      })
    )

    const valuesByPort: Record<string, unknown> = {}
    for (const row of results) valuesByPort[row.port] = row.result

    if (results.length === 1) {
      const only = results[0]
      return {
        kind: 'output',
        result: wrapSingleOutput(node, only?.result, ctx.ports, only?.port),
      }
    }

    return {
      kind: 'output',
      result: wrapMultiOutput(node, valuesByPort, ctx.ports),
    }
  },
}

export const purgeBlock: FlowBlockDefinition = {
  type: 'purge',
  category: 'data',
  portsMode: 'fixed',
  defaultConfig: () => ({
    mode: 'all',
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
          ? (classes[0] ?? '')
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
    if (dataClasses.length === 0) throw new Error('purge requires at least one dataclass')
    const filter = cfg.filter ? ctx.resolveStr(cfg.filter) : ''
    const entitySetId = cfg.entitySetId ? ctx.resolveStr(cfg.entitySetId) : ''

    const results = await Promise.all(
      dataClasses.map(async (dataClass) => {
        const res = await ctx.host.invokeIo({
          kind: 'purge',
          payload: {
            mode,
            dataClasses: [dataClass],
            dataClass,
            filter,
            entitySetId,
          },
        })
        if (!res.ok) throw new Error(res.error ?? `Purge failed (${dataClass})`)
        return { port: dataClass, result: res.result }
      })
    )

    const valuesByPort: Record<string, unknown> = {}
    for (const row of results) valuesByPort[row.port] = row.result

    if (results.length === 1) {
      const only = results[0]
      return {
        kind: 'output',
        result: wrapSingleOutput(node, only?.result, ctx.ports, only?.port),
      }
    }

    return {
      kind: 'output',
      result: wrapMultiOutput(node, valuesByPort, ctx.ports),
    }
  },
}
