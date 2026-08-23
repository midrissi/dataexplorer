import { Repeat } from 'lucide-react'
import { finalize } from 'rxjs'
import { concatMap } from 'rxjs/operators'
import {
  asEntitySelection,
  type EntitySelectionRef,
  entitySelectionNeedsFetch,
  stampEntitiesWithDataclass,
} from '../entity-selection'
import { buildForLoopResult, isNodeResult } from '../ports'
import { getPath } from '../templates'
import type { FlowNode, FlowNodeResult, ForConfig } from '../types'
import { asConfig, asString, coerceToIterable, truncateSummary } from './helpers'
import type { FlowBlockDefinition, FlowBlockExecCtx } from './types'

/** Bulk create/generate payloads are complete — do not page-fetch the whole dataclass. */
function isBulkCreateResult(value: unknown): boolean {
  if (value == null || typeof value !== 'object' || Array.isArray(value)) return false
  const obj = value as Record<string, unknown>
  return obj.created === true && Array.isArray(obj.entities)
}

/**
 * Prefer wired `in` (arrays / query entity selections). Entity selections with more
 * pages than the first fetch are expanded via `fetchAllEntities`.
 * Create/generate results (`created: true`) iterate their entities when complete;
 * when they carry an entity set with more pages, expand that set (not the whole dataclass).
 */
export async function resolveForItems(
  node: FlowNode,
  ctx: FlowBlockExecCtx,
  inbound?: unknown
): Promise<unknown[]> {
  const candidates = [inbound, ctx.ports?.inputs?.in, ctx.ports?.input?.[0]]
  for (const candidate of candidates) {
    if (isBulkCreateResult(candidate)) {
      const selection = asEntitySelection(candidate)
      if (selection && entitySelectionNeedsFetch(selection)) {
        return fetchAllFromSelection(ctx, selection)
      }
      const list = coerceToIterable(candidate)
      if (list) return list
    }
    const selection = asEntitySelection(candidate)
    if (selection) return fetchAllFromSelection(ctx, selection)
    const list = coerceToIterable(candidate)
    if (list) return list
  }
  return resolveForItemsFromConfig(node, ctx)
}

function resolveForItemsFromConfig(node: FlowNode, ctx: FlowBlockExecCtx): unknown[] {
  const cfg = asConfig<ForConfig>(node)
  const source = cfg.source ?? ''
  const resolved = ctx.resolveStr(source)
  const fromPath = getPath(
    { vars: ctx.vars, nodes: ctx.nodeOutputs, item: ctx.currentItem },
    source.replace(/^\{\{|\}\}$/g, '').trim()
  )
  const pathItems = coerceToIterable(fromPath)
  if (pathItems) return pathItems
  if (isNodeResult(ctx.nodeOutputs[source])) {
    const r = ctx.nodeOutputs[source] as FlowNodeResult
    const fromStdout = coerceToIterable(r.stdout)
    if (fromStdout) return fromStdout
    const fromOut0 = coerceToIterable(r.output[0])
    if (fromOut0) return fromOut0
    return []
  }
  const fromNode = coerceToIterable(ctx.nodeOutputs[source])
  if (fromNode) return fromNode
  const n = Number(resolved)
  if (Number.isFinite(n) && n >= 0 && resolved.trim() !== '' && !resolved.trim().startsWith('[')) {
    return Array.from({ length: Math.floor(n) }, (_, i) => i)
  }
  try {
    const parsed = JSON.parse(resolved)
    const fromParsed = coerceToIterable(parsed)
    if (fromParsed) return fromParsed
    return parsed === undefined ? [] : [parsed]
  } catch {
    return resolved ? [resolved] : []
  }
}

async function fetchAllFromSelection(
  ctx: FlowBlockExecCtx,
  ref: EntitySelectionRef
): Promise<unknown[]> {
  if (!ref.dataclass && !ref.entitySetId) return ref.entities
  if (!entitySelectionNeedsFetch(ref)) return ref.entities

  const res = await ctx.host.invokeIo({
    kind: 'fetchAllEntities',
    payload: {
      dataClass: ref.dataclass,
      filter: ref.filter ?? '',
      entitySetId: ref.entitySetId ?? '',
      pageSize: ref.pageSize ?? 200,
    },
  })
  if (!res.ok) throw new Error(res.error ?? 'Failed to fetch all entity pages')
  const body = res.result as { entities?: unknown[]; dataclass?: string } | null
  const entities = Array.isArray(body?.entities) ? body.entities : ref.entities
  const dataclass =
    (typeof body?.dataclass === 'string' && body.dataclass.trim()) || ref.dataclass || ''
  return stampEntitiesWithDataclass(entities, dataclass)
}

export const forBlock: FlowBlockDefinition = {
  type: 'for',
  category: 'logic',
  defaultConfig: () => ({ source: '' }),
  defaultPorts: () => ({
    inputs: [{ name: 'in' }],
    outputs: [
      { name: 'item' },
      { name: 'index' },
      { name: 'items' },
      { name: 'done' },
      { name: 'error' },
    ],
  }),
  icon: Repeat,
  accent: {
    bar: 'bg-cyan-500',
    chip: 'border-cyan-500/40 bg-cyan-500/15 text-cyan-700 dark:text-cyan-400',
  },
  labelKey: 'flows.nodes.for.label',
  useCaseKey: 'flows.nodes.for.useCase',
  docKey: 'flows.nodes.for.doc',
  summary: (config) => {
    const source = asString(config.source).trim()
    return source ? truncateSummary(source) : 'In'
  },
  configEntries: (config) => {
    const source = asString(config.source).trim()
    return source ? [{ key: 'source', value: source }] : []
  },
  run: (node, ctx) => {
    const in$ = ctx.inputs.in
    if (!in$) {
      ctx.complete()
      return
    }
    return in$
      .pipe(
        concatMap(async (inbound) => {
          if (ctx.host.control.isStopRequested()) throw new Error('__FLOW_STOPPED__')
          const gate = await ctx.host.control.waitIfPaused()
          if (gate === 'stop') throw new Error('__FLOW_STOPPED__')

          const ports = ctx.refreshPorts()
          const execCtx: FlowBlockExecCtx = {
            resolveStr: ctx.resolveStr,
            evaluateBindings: ctx.evaluateBindings,
            host: ctx.host,
            vars: ctx.vars,
            nodeOutputs: ctx.nodeOutputs,
            currentItem: ctx.getItem(),
            currentIndex: ctx.getIndex(),
            ports,
            log: ctx.log,
            getTimingSnapshot: ctx.getTimingSnapshot,
          }
          const sourceItems = await resolveForItems(node, execCtx, inbound)
          const cfg = asConfig<ForConfig>(node)
          const collect = cfg.collect !== false
          const mapped: unknown[] = []

          ctx.emit('items', sourceItems)

          for (let i = 0; i < sourceItems.length; i++) {
            if (ctx.host.control.isStopRequested()) throw new Error('__FLOW_STOPPED__')
            ctx.setItem(sourceItems[i])
            ctx.setIndex(i)

            const waiters = ctx.waitNextBodyResults?.() ?? null
            ctx.emit('item', sourceItems[i])
            ctx.emit('index', i)

            if (waiters) {
              const values = await waiters
              if (collect) mapped.push(values.length === 1 ? values[0] : values)
            } else if (collect) {
              mapped.push(sourceItems[i])
            }
          }

          ctx.setItem(undefined)
          ctx.setIndex(0)
          if (collect) {
            ctx.emit('items', mapped)
            ctx.emit('done', mapped)
          } else {
            const summary = { iterations: sourceItems.length }
            ctx.emit('items', summary)
            ctx.emit('done', summary)
          }
        }),
        finalize(() => ctx.complete())
      )
      .subscribe({
        error: (err) => {
          const message = err instanceof Error ? err.message : String(err)
          ctx.log('error', message, node.id)
          ctx.emit('error', {
            message,
            name: err instanceof Error ? err.name : undefined,
          })
          ctx.complete()
        },
      })
  },
  execute: async (node, ctx) => {
    const items = await resolveForItems(node, ctx, ctx.ports?.inputs?.in ?? ctx.ports?.input?.[0])
    return {
      kind: 'for',
      items,
      result: buildForLoopResult(node, ctx.ports, { index: 0, items }),
    }
  },
}
