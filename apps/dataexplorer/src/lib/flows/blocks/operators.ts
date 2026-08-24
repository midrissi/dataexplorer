/** RxJS operator blocks — client-only stream transforms (see https://rxjs.dev/guide/operators). */

import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Ban,
  BetweenHorizonalStart,
  Binary,
  Boxes,
  Combine,
  FastForward,
  Filter,
  FlipHorizontal2,
  Gauge,
  GitBranchPlus,
  GitMerge,
  Hash,
  Layers,
  ListFilter,
  ListOrdered,
  Maximize2,
  Minimize2,
  Package,
  Pause,
  Radio,
  Redo2,
  RefreshCw,
  ShieldAlert,
  Shuffle,
  SkipForward,
  Sparkles,
  Split,
  Timer,
  UnfoldHorizontal,
  Waypoints,
  Zap,
} from 'lucide-react'
import {
  combineLatest,
  concat,
  EMPTY,
  finalize,
  forkJoin,
  from,
  merge,
  type Observable,
  of,
  race,
  zip,
} from 'rxjs'
import {
  auditTime,
  bufferCount,
  bufferTime,
  catchError,
  concatMap,
  count,
  debounceTime,
  defaultIfEmpty,
  delay,
  distinctUntilChanged,
  elementAt,
  exhaustMap,
  first,
  ignoreElements,
  last,
  map,
  max,
  mergeMap,
  min,
  pairwise,
  retry,
  sampleTime,
  skip,
  startWith,
  switchMap,
  take,
  takeLast,
  takeWhile,
  tap,
  throttleTime,
  timeout,
  toArray,
  withLatestFrom,
} from 'rxjs/operators'
import { runEvaluateCode } from '../evaluate'
import type { FlowPort } from '../types'
import { asString, truncateSummary } from './helpers'
import { standardInOutPorts } from './registry'
import { rxjsDocsUrlForBlockType } from './rxjs-docs'
import type { FlowBlockDefinition, FlowBlockStreamCtx } from './types'

const OP_ACCENT = {
  bar: 'bg-violet-500',
  chip: 'border-violet-500/40 bg-violet-500/15 text-violet-700 dark:text-violet-400',
} as const

const MULTI_IN: FlowPort[] = [{ name: 'in' }, { name: 'in2' }]
const PAIR_IN: FlowPort[] = [{ name: 'in' }, { name: 'in2' }]

function multiInPorts(): { inputs: FlowPort[]; outputs: FlowPort[] } {
  return { inputs: MULTI_IN, outputs: [{ name: 'stdout' }, { name: 'error' }] }
}

function pairInPorts(): { inputs: FlowPort[]; outputs: FlowPort[] } {
  return { inputs: PAIR_IN, outputs: [{ name: 'stdout' }, { name: 'error' }] }
}

async function evalWithValue(
  ctx: FlowBlockStreamCtx,
  code: string,
  value: unknown
): Promise<unknown> {
  ctx.setItem(value)
  const bindings = {
    ...ctx.evaluateBindings(),
    item: value,
    input: [value],
    inputs: { in: value },
  }
  const result = await runEvaluateCode(code, bindings as never)
  if (!result.ok) throw new Error(result.error)
  return result.value
}

function pipeInOut(
  ctx: FlowBlockStreamCtx,
  transform: (src: Observable<unknown>) => Observable<unknown>
) {
  const src$ = ctx.inputs.in ?? of()
  return transform(src$)
    .pipe(finalize(() => ctx.complete()))
    .subscribe({
      next: (v) => ctx.emit('stdout', v),
      error: (err) => {
        const message = err instanceof Error ? err.message : String(err)
        ctx.log('error', message, null)
        ctx.emit('error', {
          message,
          name: err instanceof Error ? err.name : undefined,
        })
        ctx.complete()
      },
    })
}

function inputSources(
  ctx: FlowBlockStreamCtx,
  node?: { data: { inputs?: FlowPort[] } }
): Observable<unknown>[] {
  const declared = node?.data.inputs
  if (declared?.length) {
    const ordered: Observable<unknown>[] = []
    for (const p of declared) {
      const src = ctx.inputs[p.name]
      if (src) ordered.push(src)
    }
    return ordered
  }
  return Object.values(ctx.inputs).filter(Boolean) as Observable<unknown>[]
}

function mergeSources(sources: Observable<unknown>[]): Observable<unknown> {
  const first = sources[0]
  if (sources.length === 0) return of()
  if (sources.length === 1 && first) return first
  return merge(...sources)
}

function exprSummary(c: Record<string, unknown>) {
  return truncateSummary(asString(c.expression))
}

function exprEntries(c: Record<string, unknown>) {
  const expression = asString(c.expression).trim()
  return expression ? [{ key: 'expression', value: expression }] : []
}

function num(config: Record<string, unknown>, key: string, fallback: number): number {
  const n = Number(config[key])
  return Number.isFinite(n) ? n : fallback
}

function opBlock(
  partial: Omit<FlowBlockDefinition, 'category' | 'clientOnly' | 'accent'> & {
    category?: FlowBlockDefinition['category']
  }
): FlowBlockDefinition {
  return {
    category: 'operators',
    clientOnly: true,
    accent: OP_ACCENT,
    rxjsDocsUrl: rxjsDocsUrlForBlockType(partial.type),
    ...partial,
  }
}

/** Combination operators: inspector can add/remove named inputs (`in`, `in2`, …). */
function multiInOpBlock(
  partial: Omit<
    FlowBlockDefinition,
    'category' | 'clientOnly' | 'accent' | 'portsMode' | 'defaultPorts'
  > & {
    defaultPorts?: FlowBlockDefinition['defaultPorts']
  }
): FlowBlockDefinition {
  return opBlock({
    portsMode: 'inputs',
    defaultPorts: multiInPorts,
    ...partial,
  })
}

// —— Transformation ——

export const opMapBlock = opBlock({
  type: 'opMap',
  defaultConfig: () => ({ expression: 'item' }),
  defaultPorts: standardInOutPorts,
  icon: Sparkles,
  labelKey: 'flows.nodes.opMap.label',
  useCaseKey: 'flows.nodes.opMap.useCase',
  docKey: 'flows.nodes.opMap.doc',
  summary: exprSummary,
  configEntries: exprEntries,
  run: (node, ctx) => {
    const expression = asString(node.data.config.expression).trim() || 'item'
    return pipeInOut(ctx, (src$) =>
      src$.pipe(concatMap(async (value) => evalWithValue(ctx, expression, value)))
    )
  },
})

/** scan via async accumulator (expression sees `acc` and `item`). */
export const opScanBlock = opBlock({
  type: 'opScan',
  defaultConfig: () => ({ expression: '(acc ?? 0) + Number(item)', seed: '0' }),
  defaultPorts: standardInOutPorts,
  icon: Binary,
  labelKey: 'flows.nodes.opScan.label',
  useCaseKey: 'flows.nodes.opScan.useCase',
  docKey: 'flows.nodes.opScan.doc',
  summary: exprSummary,
  configEntries: (c) => [
    ...exprEntries(c),
    ...(asString(c.seed).trim() ? [{ key: 'seed', value: asString(c.seed) }] : []),
  ],
  run: (node, ctx) => {
    const expression = asString(node.data.config.expression).trim() || '(acc ?? 0) + Number(item)'
    const seedRaw = asString(node.data.config.seed).trim()
    let acc: unknown = 0
    if (seedRaw) {
      try {
        acc = JSON.parse(seedRaw)
      } catch {
        acc = seedRaw
      }
    }
    return pipeInOut(ctx, (src$) =>
      src$.pipe(
        concatMap(async (item) => {
          ctx.setItem(item)
          const bindings = {
            ...ctx.evaluateBindings(),
            item,
            acc,
            input: [item],
            inputs: { in: item },
          }
          const result = await runEvaluateCode(expression, bindings as never)
          if (!result.ok) throw new Error(result.error)
          acc = result.value
          return acc
        })
      )
    )
  },
})

export const opReduceBlock = opBlock({
  type: 'opReduce',
  defaultConfig: () => ({ expression: '(acc ?? 0) + Number(item)', seed: '0' }),
  defaultPorts: standardInOutPorts,
  icon: Package,
  labelKey: 'flows.nodes.opReduce.label',
  useCaseKey: 'flows.nodes.opReduce.useCase',
  docKey: 'flows.nodes.opReduce.doc',
  summary: exprSummary,
  configEntries: (c) => [
    ...exprEntries(c),
    ...(asString(c.seed).trim() ? [{ key: 'seed', value: asString(c.seed) }] : []),
  ],
  run: (node, ctx) => {
    const expression = asString(node.data.config.expression).trim() || '(acc ?? 0) + Number(item)'
    const seedRaw = asString(node.data.config.seed).trim()
    let seed: unknown = 0
    if (seedRaw) {
      try {
        seed = JSON.parse(seedRaw)
      } catch {
        seed = seedRaw
      }
    }
    return pipeInOut(ctx, (src$) =>
      src$.pipe(
        toArray(),
        concatMap(async (items) => {
          let acc = seed
          for (const item of items) {
            ctx.setItem(item)
            const bindings = {
              ...ctx.evaluateBindings(),
              item,
              acc,
              input: [item],
              inputs: { in: item },
            }
            const result = await runEvaluateCode(expression, bindings as never)
            if (!result.ok) throw new Error(result.error)
            acc = result.value
          }
          return acc
        })
      )
    )
  },
})

export const opConcatMapBlock = opBlock({
  type: 'opConcatMap',
  defaultConfig: () => ({ expression: 'Array.isArray(item) ? item : [item]' }),
  defaultPorts: standardInOutPorts,
  icon: Layers,
  labelKey: 'flows.nodes.opConcatMap.label',
  useCaseKey: 'flows.nodes.opConcatMap.useCase',
  docKey: 'flows.nodes.opConcatMap.doc',
  summary: exprSummary,
  configEntries: exprEntries,
  run: (node, ctx) => {
    const expression =
      asString(node.data.config.expression).trim() || 'Array.isArray(item) ? item : [item]'
    return pipeInOut(ctx, (src$) =>
      src$.pipe(
        concatMap(async (value) => {
          const inner = await evalWithValue(ctx, expression, value)
          const arr = Array.isArray(inner) ? inner : inner === undefined ? [] : [inner]
          return from(arr)
        }),
        concatMap((inner) => inner)
      )
    )
  },
})

export const opMergeMapBlock = opBlock({
  type: 'opMergeMap',
  defaultConfig: () => ({ expression: 'Array.isArray(item) ? item : [item]' }),
  defaultPorts: standardInOutPorts,
  icon: UnfoldHorizontal,
  labelKey: 'flows.nodes.opMergeMap.label',
  useCaseKey: 'flows.nodes.opMergeMap.useCase',
  docKey: 'flows.nodes.opMergeMap.doc',
  summary: exprSummary,
  configEntries: exprEntries,
  run: (node, ctx) => {
    const expression =
      asString(node.data.config.expression).trim() || 'Array.isArray(item) ? item : [item]'
    return pipeInOut(ctx, (src$) =>
      src$.pipe(
        mergeMap((value) =>
          from(
            (async () => {
              const inner = await evalWithValue(ctx, expression, value)
              return Array.isArray(inner) ? inner : inner === undefined ? [] : [inner]
            })()
          ).pipe(concatMap((arr) => from(arr)))
        )
      )
    )
  },
})

export const opSwitchMapBlock = opBlock({
  type: 'opSwitchMap',
  defaultConfig: () => ({ expression: 'Array.isArray(item) ? item : [item]' }),
  defaultPorts: standardInOutPorts,
  icon: Shuffle,
  labelKey: 'flows.nodes.opSwitchMap.label',
  useCaseKey: 'flows.nodes.opSwitchMap.useCase',
  docKey: 'flows.nodes.opSwitchMap.doc',
  summary: exprSummary,
  configEntries: exprEntries,
  run: (node, ctx) => {
    const expression =
      asString(node.data.config.expression).trim() || 'Array.isArray(item) ? item : [item]'
    return pipeInOut(ctx, (src$) =>
      src$.pipe(
        switchMap((value) =>
          from(
            (async () => {
              const inner = await evalWithValue(ctx, expression, value)
              return Array.isArray(inner) ? inner : inner === undefined ? [] : [inner]
            })()
          ).pipe(concatMap((arr) => from(arr)))
        )
      )
    )
  },
})

export const opExhaustMapBlock = opBlock({
  type: 'opExhaustMap',
  defaultConfig: () => ({ expression: 'Array.isArray(item) ? item : [item]' }),
  defaultPorts: standardInOutPorts,
  icon: Zap,
  labelKey: 'flows.nodes.opExhaustMap.label',
  useCaseKey: 'flows.nodes.opExhaustMap.useCase',
  docKey: 'flows.nodes.opExhaustMap.doc',
  summary: exprSummary,
  configEntries: exprEntries,
  run: (node, ctx) => {
    const expression =
      asString(node.data.config.expression).trim() || 'Array.isArray(item) ? item : [item]'
    return pipeInOut(ctx, (src$) =>
      src$.pipe(
        exhaustMap((value) =>
          from(
            (async () => {
              const inner = await evalWithValue(ctx, expression, value)
              return Array.isArray(inner) ? inner : inner === undefined ? [] : [inner]
            })()
          ).pipe(concatMap((arr) => from(arr)))
        )
      )
    )
  },
})

export const opBufferCountBlock = opBlock({
  type: 'opBufferCount',
  defaultConfig: () => ({ count: 2, startEvery: 0 }),
  defaultPorts: standardInOutPorts,
  icon: Boxes,
  labelKey: 'flows.nodes.opBufferCount.label',
  useCaseKey: 'flows.nodes.opBufferCount.useCase',
  docKey: 'flows.nodes.opBufferCount.doc',
  summary: (c) => `bufferCount(${asString(c.count) || '2'})`,
  configEntries: (c) => [
    { key: 'count', value: String(c.count ?? 2) },
    ...(Number(c.startEvery) > 0 ? [{ key: 'startEvery', value: String(c.startEvery) }] : []),
  ],
  run: (node, ctx) => {
    const n = Math.max(1, Math.floor(num(node.data.config, 'count', 2)))
    const every = Math.floor(num(node.data.config, 'startEvery', 0))
    return pipeInOut(ctx, (src$) =>
      every > 0 ? src$.pipe(bufferCount(n, every)) : src$.pipe(bufferCount(n))
    )
  },
})

export const opBufferTimeBlock = opBlock({
  type: 'opBufferTime',
  defaultConfig: () => ({ ms: 500 }),
  defaultPorts: standardInOutPorts,
  icon: Timer,
  labelKey: 'flows.nodes.opBufferTime.label',
  useCaseKey: 'flows.nodes.opBufferTime.useCase',
  docKey: 'flows.nodes.opBufferTime.doc',
  summary: (c) => `bufferTime(${asString(c.ms) || '500'}ms)`,
  configEntries: (c) => [{ key: 'ms', value: String(c.ms ?? 500) }],
  run: (node, ctx) => {
    const ms = Math.max(0, num(node.data.config, 'ms', 500))
    return pipeInOut(ctx, (src$) => src$.pipe(bufferTime(ms)))
  },
})

export const opPairwiseBlock = opBlock({
  type: 'opPairwise',
  defaultConfig: () => ({}),
  defaultPorts: standardInOutPorts,
  icon: BetweenHorizonalStart,
  labelKey: 'flows.nodes.opPairwise.label',
  useCaseKey: 'flows.nodes.opPairwise.useCase',
  docKey: 'flows.nodes.opPairwise.doc',
  summary: () => 'pairwise',
  run: (_node, ctx) => pipeInOut(ctx, (src$) => src$.pipe(pairwise())),
})

export const opToArrayBlock = opBlock({
  type: 'opToArray',
  defaultConfig: () => ({}),
  defaultPorts: standardInOutPorts,
  icon: ListOrdered,
  labelKey: 'flows.nodes.opToArray.label',
  useCaseKey: 'flows.nodes.opToArray.useCase',
  docKey: 'flows.nodes.opToArray.doc',
  summary: () => 'toArray',
  run: (_node, ctx) => pipeInOut(ctx, (src$) => src$.pipe(toArray())),
})

// —— Filtering ——

export const opFilterBlock = opBlock({
  type: 'opFilter',
  defaultConfig: () => ({ expression: 'Boolean(item)' }),
  defaultPorts: standardInOutPorts,
  icon: ListFilter,
  labelKey: 'flows.nodes.opFilter.label',
  useCaseKey: 'flows.nodes.opFilter.useCase',
  docKey: 'flows.nodes.opFilter.doc',
  summary: exprSummary,
  configEntries: exprEntries,
  run: (node, ctx) => {
    const expression = asString(node.data.config.expression).trim() || 'Boolean(item)'
    return pipeInOut(ctx, (src$) =>
      src$.pipe(
        concatMap(async (value) => {
          const ok = Boolean(await evalWithValue(ctx, expression, value))
          return ok ? of(value) : EMPTY
        }),
        concatMap((inner) => inner)
      )
    )
  },
})

export const opTakeBlock = opBlock({
  type: 'opTake',
  defaultConfig: () => ({ count: 1 }),
  defaultPorts: standardInOutPorts,
  icon: Hash,
  labelKey: 'flows.nodes.opTake.label',
  useCaseKey: 'flows.nodes.opTake.useCase',
  docKey: 'flows.nodes.opTake.doc',
  summary: (c) => `take(${asString(c.count) || '1'})`,
  configEntries: (c) => [{ key: 'count', value: String(c.count ?? 1) }],
  run: (node, ctx) => {
    const n = Math.max(0, Math.floor(num(node.data.config, 'count', 1)))
    return pipeInOut(ctx, (src$) => src$.pipe(take(n)))
  },
})

export const opTakeLastBlock = opBlock({
  type: 'opTakeLast',
  defaultConfig: () => ({ count: 1 }),
  defaultPorts: standardInOutPorts,
  icon: ArrowDownToLine,
  labelKey: 'flows.nodes.opTakeLast.label',
  useCaseKey: 'flows.nodes.opTakeLast.useCase',
  docKey: 'flows.nodes.opTakeLast.doc',
  summary: (c) => `takeLast(${asString(c.count) || '1'})`,
  configEntries: (c) => [{ key: 'count', value: String(c.count ?? 1) }],
  run: (node, ctx) => {
    const n = Math.max(0, Math.floor(num(node.data.config, 'count', 1)))
    return pipeInOut(ctx, (src$) => src$.pipe(takeLast(n)))
  },
})

export const opTakeWhileBlock = opBlock({
  type: 'opTakeWhile',
  defaultConfig: () => ({ expression: 'Boolean(item)', inclusive: false }),
  defaultPorts: standardInOutPorts,
  icon: FastForward,
  labelKey: 'flows.nodes.opTakeWhile.label',
  useCaseKey: 'flows.nodes.opTakeWhile.useCase',
  docKey: 'flows.nodes.opTakeWhile.doc',
  summary: exprSummary,
  configEntries: exprEntries,
  run: (node, ctx) => {
    const expression = asString(node.data.config.expression).trim() || 'Boolean(item)'
    const inclusive = Boolean(node.data.config.inclusive)
    return pipeInOut(ctx, (src$) =>
      src$.pipe(
        concatMap(async (value) => {
          const ok = Boolean(await evalWithValue(ctx, expression, value))
          return { value, ok }
        }),
        takeWhile((row) => row.ok, inclusive),
        map((row) => row.value)
      )
    )
  },
})

export const opSkipBlock = opBlock({
  type: 'opSkip',
  defaultConfig: () => ({ count: 1 }),
  defaultPorts: standardInOutPorts,
  icon: SkipForward,
  labelKey: 'flows.nodes.opSkip.label',
  useCaseKey: 'flows.nodes.opSkip.useCase',
  docKey: 'flows.nodes.opSkip.doc',
  summary: (c) => `skip(${asString(c.count) || '1'})`,
  configEntries: (c) => [{ key: 'count', value: String(c.count ?? 1) }],
  run: (node, ctx) => {
    const n = Math.max(0, Math.floor(num(node.data.config, 'count', 1)))
    return pipeInOut(ctx, (src$) => src$.pipe(skip(n)))
  },
})

export const opSkipWhileBlock = opBlock({
  type: 'opSkipWhile',
  defaultConfig: () => ({ expression: 'Boolean(item)' }),
  defaultPorts: standardInOutPorts,
  icon: ArrowUpFromLine,
  labelKey: 'flows.nodes.opSkipWhile.label',
  useCaseKey: 'flows.nodes.opSkipWhile.useCase',
  docKey: 'flows.nodes.opSkipWhile.doc',
  summary: exprSummary,
  configEntries: exprEntries,
  run: (node, ctx) => {
    const expression = asString(node.data.config.expression).trim() || 'Boolean(item)'
    let skipping = true
    return pipeInOut(ctx, (src$) =>
      src$.pipe(
        concatMap(async (value) => {
          if (!skipping) return of(value)
          const ok = Boolean(await evalWithValue(ctx, expression, value))
          if (ok) return EMPTY
          skipping = false
          return of(value)
        }),
        concatMap((inner) => inner)
      )
    )
  },
})

export const opDistinctBlock = opBlock({
  type: 'opDistinct',
  defaultConfig: () => ({}),
  defaultPorts: standardInOutPorts,
  icon: FlipHorizontal2,
  labelKey: 'flows.nodes.opDistinct.label',
  useCaseKey: 'flows.nodes.opDistinct.useCase',
  docKey: 'flows.nodes.opDistinct.doc',
  summary: () => 'distinctUntilChanged',
  run: (_node, ctx) => pipeInOut(ctx, (src$) => src$.pipe(distinctUntilChanged())),
})

export const opDebounceBlock = opBlock({
  type: 'opDebounce',
  defaultConfig: () => ({ ms: 300 }),
  defaultPorts: standardInOutPorts,
  icon: Filter,
  labelKey: 'flows.nodes.opDebounce.label',
  useCaseKey: 'flows.nodes.opDebounce.useCase',
  docKey: 'flows.nodes.opDebounce.doc',
  summary: (c) => `debounce(${asString(c.ms) || '300'}ms)`,
  configEntries: (c) => [{ key: 'ms', value: String(c.ms ?? 300) }],
  run: (node, ctx) => {
    const ms = Math.max(0, num(node.data.config, 'ms', 300))
    return pipeInOut(ctx, (src$) => src$.pipe(debounceTime(ms)))
  },
})

export const opThrottleBlock = opBlock({
  type: 'opThrottle',
  defaultConfig: () => ({ ms: 300 }),
  defaultPorts: standardInOutPorts,
  icon: Gauge,
  labelKey: 'flows.nodes.opThrottle.label',
  useCaseKey: 'flows.nodes.opThrottle.useCase',
  docKey: 'flows.nodes.opThrottle.doc',
  summary: (c) => `throttle(${asString(c.ms) || '300'}ms)`,
  configEntries: (c) => [{ key: 'ms', value: String(c.ms ?? 300) }],
  run: (node, ctx) => {
    const ms = Math.max(0, num(node.data.config, 'ms', 300))
    return pipeInOut(ctx, (src$) => src$.pipe(throttleTime(ms)))
  },
})

export const opSampleBlock = opBlock({
  type: 'opSample',
  defaultConfig: () => ({ ms: 300 }),
  defaultPorts: standardInOutPorts,
  icon: Pause,
  labelKey: 'flows.nodes.opSample.label',
  useCaseKey: 'flows.nodes.opSample.useCase',
  docKey: 'flows.nodes.opSample.doc',
  summary: (c) => `sample(${asString(c.ms) || '300'}ms)`,
  configEntries: (c) => [{ key: 'ms', value: String(c.ms ?? 300) }],
  run: (node, ctx) => {
    const ms = Math.max(1, num(node.data.config, 'ms', 300))
    return pipeInOut(ctx, (src$) => src$.pipe(sampleTime(ms)))
  },
})

export const opAuditBlock = opBlock({
  type: 'opAudit',
  defaultConfig: () => ({ ms: 300 }),
  defaultPorts: standardInOutPorts,
  icon: Timer,
  labelKey: 'flows.nodes.opAudit.label',
  useCaseKey: 'flows.nodes.opAudit.useCase',
  docKey: 'flows.nodes.opAudit.doc',
  summary: (c) => `audit(${asString(c.ms) || '300'}ms)`,
  configEntries: (c) => [{ key: 'ms', value: String(c.ms ?? 300) }],
  run: (node, ctx) => {
    const ms = Math.max(0, num(node.data.config, 'ms', 300))
    return pipeInOut(ctx, (src$) => src$.pipe(auditTime(ms)))
  },
})

export const opFirstBlock = opBlock({
  type: 'opFirst',
  defaultConfig: () => ({ expression: '' }),
  defaultPorts: standardInOutPorts,
  icon: ArrowUpFromLine,
  labelKey: 'flows.nodes.opFirst.label',
  useCaseKey: 'flows.nodes.opFirst.useCase',
  docKey: 'flows.nodes.opFirst.doc',
  summary: () => 'first',
  configEntries: exprEntries,
  run: (node, ctx) => {
    const expression = asString(node.data.config.expression).trim()
    if (!expression) {
      return pipeInOut(ctx, (src$) => src$.pipe(first()))
    }
    return pipeInOut(ctx, (src$) =>
      src$.pipe(
        concatMap(async (value) => {
          const ok = Boolean(await evalWithValue(ctx, expression, value))
          return ok ? of(value) : EMPTY
        }),
        concatMap((inner) => inner),
        first()
      )
    )
  },
})

export const opLastBlock = opBlock({
  type: 'opLast',
  defaultConfig: () => ({}),
  defaultPorts: standardInOutPorts,
  icon: ArrowDownToLine,
  labelKey: 'flows.nodes.opLast.label',
  useCaseKey: 'flows.nodes.opLast.useCase',
  docKey: 'flows.nodes.opLast.doc',
  summary: () => 'last',
  run: (_node, ctx) => pipeInOut(ctx, (src$) => src$.pipe(last())),
})

export const opElementAtBlock = opBlock({
  type: 'opElementAt',
  defaultConfig: () => ({ count: 0 }),
  defaultPorts: standardInOutPorts,
  icon: Hash,
  labelKey: 'flows.nodes.opElementAt.label',
  useCaseKey: 'flows.nodes.opElementAt.useCase',
  docKey: 'flows.nodes.opElementAt.doc',
  summary: (c) => `elementAt(${asString(c.count) || '0'})`,
  configEntries: (c) => [{ key: 'count', value: String(c.count ?? 0) }],
  run: (node, ctx) => {
    const n = Math.max(0, Math.floor(num(node.data.config, 'count', 0)))
    return pipeInOut(ctx, (src$) => src$.pipe(elementAt(n)))
  },
})

export const opIgnoreElementsBlock = opBlock({
  type: 'opIgnoreElements',
  defaultConfig: () => ({}),
  defaultPorts: standardInOutPorts,
  icon: Ban,
  labelKey: 'flows.nodes.opIgnoreElements.label',
  useCaseKey: 'flows.nodes.opIgnoreElements.useCase',
  docKey: 'flows.nodes.opIgnoreElements.doc',
  summary: () => 'ignoreElements',
  run: (_node, ctx) => pipeInOut(ctx, (src$) => src$.pipe(ignoreElements())),
})

// —— Combination ——

export const opMergeBlock = multiInOpBlock({
  type: 'opMerge',
  defaultConfig: () => ({}),
  icon: GitMerge,
  labelKey: 'flows.nodes.opMerge.label',
  useCaseKey: 'flows.nodes.opMerge.useCase',
  docKey: 'flows.nodes.opMerge.doc',
  summary: () => 'merge',
  run: (node, ctx) => {
    const src$ = mergeSources(inputSources(ctx, node))
    return src$.pipe(finalize(() => ctx.complete())).subscribe({
      next: (v) => ctx.emit('stdout', v),
      error: () => ctx.complete(),
    })
  },
})

export const opCombineLatestBlock = multiInOpBlock({
  type: 'opCombineLatest',
  defaultConfig: () => ({}),
  icon: Combine,
  labelKey: 'flows.nodes.opCombineLatest.label',
  useCaseKey: 'flows.nodes.opCombineLatest.useCase',
  docKey: 'flows.nodes.opCombineLatest.doc',
  summary: () => 'combineLatest',
  run: (node, ctx) => {
    const sources = inputSources(ctx, node)
    const only = sources[0]
    const src$ =
      sources.length === 0
        ? of([])
        : sources.length === 1 && only
          ? only.pipe(map((v) => [v]))
          : combineLatest(sources)
    return src$.pipe(finalize(() => ctx.complete())).subscribe({
      next: (v) => ctx.emit('stdout', v),
      error: () => ctx.complete(),
    })
  },
})

export const opConcatBlock = multiInOpBlock({
  type: 'opConcat',
  defaultConfig: () => ({}),
  icon: Split,
  labelKey: 'flows.nodes.opConcat.label',
  useCaseKey: 'flows.nodes.opConcat.useCase',
  docKey: 'flows.nodes.opConcat.doc',
  summary: () => 'concat',
  run: (node, ctx) => {
    const sources = inputSources(ctx, node)
    const src$ = sources.length === 0 ? of() : concat(...sources)
    return src$.pipe(finalize(() => ctx.complete())).subscribe({
      next: (v) => ctx.emit('stdout', v),
      error: () => ctx.complete(),
    })
  },
})

export const opZipBlock = multiInOpBlock({
  type: 'opZip',
  defaultConfig: () => ({}),
  icon: Waypoints,
  labelKey: 'flows.nodes.opZip.label',
  useCaseKey: 'flows.nodes.opZip.useCase',
  docKey: 'flows.nodes.opZip.doc',
  summary: () => 'zip',
  run: (node, ctx) => {
    const sources = inputSources(ctx, node)
    const only = sources[0]
    const src$ =
      sources.length === 0
        ? of([])
        : sources.length === 1 && only
          ? only.pipe(map((v) => [v]))
          : zip(...sources)
    return src$.pipe(finalize(() => ctx.complete())).subscribe({
      next: (v) => ctx.emit('stdout', v),
      error: () => ctx.complete(),
    })
  },
})

export const opWithLatestFromBlock = multiInOpBlock({
  type: 'opWithLatestFrom',
  defaultConfig: () => ({}),
  defaultPorts: pairInPorts,
  icon: GitBranchPlus,
  labelKey: 'flows.nodes.opWithLatestFrom.label',
  useCaseKey: 'flows.nodes.opWithLatestFrom.useCase',
  docKey: 'flows.nodes.opWithLatestFrom.doc',
  summary: () => 'withLatestFrom',
  run: (_node, ctx) => {
    const primary = ctx.inputs.in ?? of()
    const others = Object.entries(ctx.inputs)
      .filter(([name]) => name !== 'in')
      .map(([, obs]) => obs)
      .filter(Boolean) as Observable<unknown>[]
    const src$ =
      others.length === 0 ? primary.pipe(map((v) => [v])) : primary.pipe(withLatestFrom(...others))
    return src$.pipe(finalize(() => ctx.complete())).subscribe({
      next: (v) => ctx.emit('stdout', v),
      error: () => ctx.complete(),
    })
  },
})

export const opStartWithBlock = opBlock({
  type: 'opStartWith',
  defaultConfig: () => ({ expression: 'null' }),
  defaultPorts: standardInOutPorts,
  icon: Redo2,
  labelKey: 'flows.nodes.opStartWith.label',
  useCaseKey: 'flows.nodes.opStartWith.useCase',
  docKey: 'flows.nodes.opStartWith.doc',
  summary: exprSummary,
  configEntries: exprEntries,
  run: (node, ctx) => {
    const expression = asString(node.data.config.expression).trim() || 'null'
    return pipeInOut(ctx, (src$) =>
      from(evalWithValue(ctx, expression, undefined)).pipe(
        concatMap((seed) => src$.pipe(startWith(seed)))
      )
    )
  },
})

export const opRaceBlock = multiInOpBlock({
  type: 'opRace',
  defaultConfig: () => ({}),
  icon: Gauge,
  labelKey: 'flows.nodes.opRace.label',
  useCaseKey: 'flows.nodes.opRace.useCase',
  docKey: 'flows.nodes.opRace.doc',
  summary: () => 'race',
  run: (node, ctx) => {
    const sources = inputSources(ctx, node)
    const src$ = sources.length === 0 ? of() : race(...sources)
    return src$.pipe(finalize(() => ctx.complete())).subscribe({
      next: (v) => ctx.emit('stdout', v),
      error: () => ctx.complete(),
    })
  },
})

export const opForkJoinBlock = multiInOpBlock({
  type: 'opForkJoin',
  defaultConfig: () => ({}),
  icon: Combine,
  labelKey: 'flows.nodes.opForkJoin.label',
  useCaseKey: 'flows.nodes.opForkJoin.useCase',
  docKey: 'flows.nodes.opForkJoin.doc',
  summary: () => 'forkJoin',
  run: (node, ctx) => {
    const sources = inputSources(ctx, node)
    const only = sources[0]
    const src$ =
      sources.length === 0
        ? of([])
        : sources.length === 1 && only
          ? only.pipe(
              last(),
              map((v) => [v])
            )
          : forkJoin(sources)
    return src$.pipe(finalize(() => ctx.complete())).subscribe({
      next: (v) => ctx.emit('stdout', v),
      error: () => ctx.complete(),
    })
  },
})

// —— Utility / aggregate ——

export const opTapBlock = opBlock({
  type: 'opTap',
  defaultConfig: () => ({ message: '{{item}}' }),
  defaultPorts: standardInOutPorts,
  icon: Radio,
  labelKey: 'flows.nodes.opTap.label',
  useCaseKey: 'flows.nodes.opTap.useCase',
  docKey: 'flows.nodes.opTap.doc',
  summary: (c) => truncateSummary(asString(c.message)),
  configEntries: (c) => {
    const message = asString(c.message).trim()
    return message ? [{ key: 'message', value: message }] : []
  },
  run: (node, ctx) => {
    const template = asString(node.data.config.message).trim() || '{{item}}'
    return pipeInOut(ctx, (src$) =>
      src$.pipe(
        tap((value) => {
          ctx.setItem(value)
          const msg = ctx.resolveStr(template.replace(/\{\{\s*item\s*\}\}/g, String(value)))
          ctx.log('info', msg || String(value), node.id, value)
        })
      )
    )
  },
})

export const opDelayBlock = opBlock({
  type: 'opDelay',
  palette: false,
  defaultConfig: () => ({ ms: 300 }),
  defaultPorts: standardInOutPorts,
  icon: Timer,
  labelKey: 'flows.nodes.opDelay.label',
  useCaseKey: 'flows.nodes.opDelay.useCase',
  docKey: 'flows.nodes.opDelay.doc',
  summary: (c) => `delay(${asString(c.ms) || '300'}ms)`,
  configEntries: (c) => [{ key: 'ms', value: String(c.ms ?? 300) }],
  run: (node, ctx) => {
    const ms = Math.max(0, num(node.data.config, 'ms', 300))
    return pipeInOut(ctx, (src$) => src$.pipe(delay(ms)))
  },
})

export const opTimeoutBlock = opBlock({
  type: 'opTimeout',
  defaultConfig: () => ({ ms: 5000 }),
  defaultPorts: standardInOutPorts,
  icon: Timer,
  labelKey: 'flows.nodes.opTimeout.label',
  useCaseKey: 'flows.nodes.opTimeout.useCase',
  docKey: 'flows.nodes.opTimeout.doc',
  summary: (c) => `timeout(${asString(c.ms) || '5000'}ms)`,
  configEntries: (c) => [{ key: 'ms', value: String(c.ms ?? 5000) }],
  run: (node, ctx) => {
    const ms = Math.max(1, num(node.data.config, 'ms', 5000))
    return pipeInOut(ctx, (src$) => src$.pipe(timeout({ each: ms })))
  },
})

export const opDefaultIfEmptyBlock = opBlock({
  type: 'opDefaultIfEmpty',
  defaultConfig: () => ({ expression: 'null' }),
  defaultPorts: standardInOutPorts,
  icon: Package,
  labelKey: 'flows.nodes.opDefaultIfEmpty.label',
  useCaseKey: 'flows.nodes.opDefaultIfEmpty.useCase',
  docKey: 'flows.nodes.opDefaultIfEmpty.doc',
  summary: exprSummary,
  configEntries: exprEntries,
  run: (node, ctx) => {
    const expression = asString(node.data.config.expression).trim() || 'null'
    return pipeInOut(ctx, (src$) =>
      from(evalWithValue(ctx, expression, undefined)).pipe(
        concatMap((def) => src$.pipe(defaultIfEmpty(def)))
      )
    )
  },
})

export const opCountBlock = opBlock({
  type: 'opCount',
  defaultConfig: () => ({}),
  defaultPorts: standardInOutPorts,
  icon: Hash,
  labelKey: 'flows.nodes.opCount.label',
  useCaseKey: 'flows.nodes.opCount.useCase',
  docKey: 'flows.nodes.opCount.doc',
  summary: () => 'count',
  run: (_node, ctx) => pipeInOut(ctx, (src$) => src$.pipe(count())),
})

export const opMaxBlock = opBlock({
  type: 'opMax',
  defaultConfig: () => ({}),
  defaultPorts: standardInOutPorts,
  icon: Maximize2,
  labelKey: 'flows.nodes.opMax.label',
  useCaseKey: 'flows.nodes.opMax.useCase',
  docKey: 'flows.nodes.opMax.doc',
  summary: () => 'max',
  run: (_node, ctx) =>
    pipeInOut(ctx, (src$) =>
      src$.pipe(max((a, b) => (Number(a) === Number(b) ? 0 : Number(a) < Number(b) ? -1 : 1)))
    ),
})

export const opMinBlock = opBlock({
  type: 'opMin',
  defaultConfig: () => ({}),
  defaultPorts: standardInOutPorts,
  icon: Minimize2,
  labelKey: 'flows.nodes.opMin.label',
  useCaseKey: 'flows.nodes.opMin.useCase',
  docKey: 'flows.nodes.opMin.doc',
  summary: () => 'min',
  run: (_node, ctx) =>
    pipeInOut(ctx, (src$) =>
      src$.pipe(min((a, b) => (Number(a) === Number(b) ? 0 : Number(a) < Number(b) ? -1 : 1)))
    ),
})

export const opEveryBlock = opBlock({
  type: 'opEvery',
  defaultConfig: () => ({ expression: 'Boolean(item)' }),
  defaultPorts: standardInOutPorts,
  icon: ListFilter,
  labelKey: 'flows.nodes.opEvery.label',
  useCaseKey: 'flows.nodes.opEvery.useCase',
  docKey: 'flows.nodes.opEvery.doc',
  summary: exprSummary,
  configEntries: exprEntries,
  run: (node, ctx) => {
    const expression = asString(node.data.config.expression).trim() || 'Boolean(item)'
    return pipeInOut(ctx, (src$) =>
      src$.pipe(
        toArray(),
        concatMap(async (items) => {
          for (const item of items) {
            if (!(await evalWithValue(ctx, expression, item))) return false
          }
          return true
        })
      )
    )
  },
})

// —— Error handling ——

export const opCatchErrorBlock = opBlock({
  type: 'opCatchError',
  defaultConfig: () => ({ expression: 'null' }),
  defaultPorts: standardInOutPorts,
  icon: ShieldAlert,
  labelKey: 'flows.nodes.opCatchError.label',
  useCaseKey: 'flows.nodes.opCatchError.useCase',
  docKey: 'flows.nodes.opCatchError.doc',
  summary: exprSummary,
  configEntries: exprEntries,
  run: (node, ctx) => {
    const expression = asString(node.data.config.expression).trim() || 'null'
    return pipeInOut(ctx, (src$) =>
      src$.pipe(
        catchError((err) => {
          ctx.log('warn', err instanceof Error ? err.message : String(err), node.id)
          return from(evalWithValue(ctx, expression, err)).pipe(
            concatMap((fallback) => of(fallback))
          )
        })
      )
    )
  },
})

export const opRetryBlock = opBlock({
  type: 'opRetry',
  defaultConfig: () => ({ count: 2 }),
  defaultPorts: standardInOutPorts,
  icon: RefreshCw,
  labelKey: 'flows.nodes.opRetry.label',
  useCaseKey: 'flows.nodes.opRetry.useCase',
  docKey: 'flows.nodes.opRetry.doc',
  summary: (c) => `retry(${asString(c.count) || '2'})`,
  configEntries: (c) => [{ key: 'count', value: String(c.count ?? 2) }],
  run: (node, ctx) => {
    const n = Math.max(0, Math.floor(num(node.data.config, 'count', 2)))
    return pipeInOut(ctx, (src$) => src$.pipe(retry(n)))
  },
})

/** Canonical list registered into the palette (dedupe by type). */
export const OPERATOR_BLOCKS: FlowBlockDefinition[] = [
  // transform
  opMapBlock,
  opScanBlock,
  opReduceBlock,
  opConcatMapBlock,
  opMergeMapBlock,
  opSwitchMapBlock,
  opExhaustMapBlock,
  opBufferCountBlock,
  opBufferTimeBlock,
  opPairwiseBlock,
  opToArrayBlock,
  // filter
  opFilterBlock,
  opTakeBlock,
  opTakeLastBlock,
  opTakeWhileBlock,
  opSkipBlock,
  opSkipWhileBlock,
  opDistinctBlock,
  opDebounceBlock,
  opThrottleBlock,
  opSampleBlock,
  opAuditBlock,
  opFirstBlock,
  opLastBlock,
  opElementAtBlock,
  opIgnoreElementsBlock,
  // combine
  opMergeBlock,
  opCombineLatestBlock,
  opConcatBlock,
  opZipBlock,
  opWithLatestFromBlock,
  opStartWithBlock,
  opRaceBlock,
  opForkJoinBlock,
  // utility
  opTapBlock,
  opDelayBlock,
  opTimeoutBlock,
  opDefaultIfEmptyBlock,
  opCountBlock,
  opMaxBlock,
  opMinBlock,
  opEveryBlock,
  // error
  opCatchErrorBlock,
  opRetryBlock,
]
