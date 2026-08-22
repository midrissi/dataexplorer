/** Shared CSV import config helpers — re-export stream helpers used by runner. */

import { EMPTY, finalize, from, merge, type Observable, of, Subject, Subscription } from 'rxjs'
import { concatMap, shareReplay } from 'rxjs/operators'
import { getFlowBlock, isExecutableFlowNodeType } from './blocks/registry'
import type { FlowBlockDefinition, FlowBlockExecCtx, FlowBlockStreamCtx } from './blocks/types'
import {
  buildForLoopResult,
  buildNodeResult,
  defaultPortsForType,
  FLOW_ERROR_PORT_NAME,
  flowErrorPayload,
  hasErrorOutputPort,
  primaryNodeValue,
  wrapSingleOutput,
} from './ports'
import type { FlowDocument, FlowNode, FlowNodeResult, FlowPort } from './types'

export type PortSubjects = Map<string, Map<string, Subject<unknown>>>
export type LatestInputs = Map<string, Map<string, unknown>>
export type LatestOutputs = Map<string, Map<string, unknown>>

function outputPorts(node: FlowNode): FlowPort[] {
  return node.data.outputs?.length ? node.data.outputs : defaultPortsForType(node.type).outputs
}

function inputPorts(node: FlowNode): FlowPort[] {
  return node.data.inputs?.length ? node.data.inputs : defaultPortsForType(node.type).inputs
}

export function primaryOutputName(node: FlowNode): string {
  return outputPorts(node)[0]?.name ?? 'stdout'
}

function resolveHandle(
  node: FlowNode | undefined,
  handle: string | null | undefined,
  kind: 'source' | 'target'
): string | null {
  if (!node) return handle && handle !== 'default' ? handle : null
  const ports = kind === 'source' ? outputPorts(node) : inputPorts(node)
  const primary = ports[0]?.name
  if (handle == null || handle === 'default') return primary ?? null
  return handle
}

export function createPortSubjects(doc: FlowDocument): PortSubjects {
  const out: PortSubjects = new Map()
  for (const node of doc.nodes) {
    const byPort = new Map<string, Subject<unknown>>()
    for (const p of outputPorts(node)) {
      byPort.set(p.name, new Subject<unknown>())
    }
    out.set(node.id, byPort)
  }
  return out
}

export function buildInputObservables(
  doc: FlowDocument,
  outputSubjects: PortSubjects,
  latestInputs: LatestInputs
): Map<string, Record<string, Observable<unknown>>> {
  const nodeById = new Map(doc.nodes.map((n) => [n.id, n]))
  const result = new Map<string, Record<string, Observable<unknown>>>()

  for (const node of doc.nodes) {
    const ports = inputPorts(node)
    const record: Record<string, Observable<unknown>> = {}
    const inboundByPort = new Map<string, Observable<unknown>[]>()

    for (const edge of doc.edges) {
      if (edge.target !== node.id) continue
      const sourceNode = nodeById.get(edge.source)
      const sourcePort = resolveHandle(sourceNode, edge.sourceHandle, 'source')
      const targetPort = resolveHandle(node, edge.targetHandle, 'target')
      if (!sourcePort || !targetPort) continue
      const src$ = outputSubjects.get(edge.source)?.get(sourcePort)
      if (!src$) continue
      const shared = src$.pipe(shareReplay({ bufferSize: 1, refCount: true }))
      const list = inboundByPort.get(targetPort) ?? []
      list.push(shared)
      inboundByPort.set(targetPort, list)
    }

    for (const p of ports) {
      const sources = inboundByPort.get(p.name) ?? []
      // Omit unwired ports so multi-input operators (combineLatest, merge, …)
      // only see connected sources — hanging Subjects would never complete.
      if (sources.length === 0) continue
      const first = sources[0]
      const merged: Observable<unknown> = sources.length === 1 && first ? first : merge(...sources)

      record[p.name] = merged.pipe(
        concatMap((value) => {
          let nodeMap = latestInputs.get(node.id)
          if (!nodeMap) {
            nodeMap = new Map()
            latestInputs.set(node.id, nodeMap)
          }
          nodeMap.set(p.name, value)
          return of(value)
        })
      )
    }

    for (const [portName, sources] of inboundByPort) {
      if (record[portName]) continue
      const first = sources[0]
      const merged = sources.length === 1 && first ? first : merge(...sources)
      record[portName] = merged.pipe(
        concatMap((value) => {
          let nodeMap = latestInputs.get(node.id)
          if (!nodeMap) {
            nodeMap = new Map()
            latestInputs.set(node.id, nodeMap)
          }
          nodeMap.set(portName, value)
          return of(value)
        })
      )
    }

    result.set(node.id, record)
  }

  return result
}

export function portsFromLatest(
  node: FlowNode,
  latestInputs: LatestInputs
): { input: unknown[]; inputs: Record<string, unknown> } {
  const ports = inputPorts(node)
  const nodeMap = latestInputs.get(node.id)
  const input: unknown[] = ports.map((p) => nodeMap?.get(p.name))
  const inputs: Record<string, unknown> = {}
  for (const p of ports) {
    inputs[p.name] = nodeMap?.get(p.name)
  }
  return { input, inputs }
}

/**
 * Bind a single-input execute to the value that triggered this run.
 * Latest-port maps can be overwritten by concurrent wires (e.g. generate.stdout
 * and for.item both feeding log.in) between the trigger and `await`.
 */
export function portsWithPrimaryInbound(
  node: FlowNode,
  ports: { input: unknown[]; inputs: Record<string, unknown> },
  inbound: unknown
): { input: unknown[]; inputs: Record<string, unknown> } {
  const names = inputPorts(node)
  if (names.length !== 1) return ports
  const name = names[0]?.name
  if (!name) return ports
  return {
    input: names.map((p) => (p.name === name ? inbound : ports.inputs[p.name])),
    inputs: { ...ports.inputs, [name]: inbound },
  }
}

export function completeNodeOutputs(node: FlowNode, outputSubjects: PortSubjects) {
  const outs = outputSubjects.get(node.id)
  if (!outs) return
  for (const s of outs.values()) {
    if (!s.isStopped) s.complete()
  }
}

/**
 * Pause / step / breakpoint gate for `run()` blocks (operators, if, for, …).
 * Execute-adapted nodes use `onBeforeExecute` inside `adaptExecuteToStream` instead.
 * On stop, skip the value without erroring the stream (operators would log `__FLOW_STOPPED__`).
 */
export function gateStreamInputs(
  inputs: Record<string, Observable<unknown>>,
  gate: () => Promise<'continue' | 'stop'>
): Record<string, Observable<unknown>> {
  const out: Record<string, Observable<unknown>> = {}
  for (const [name, src$] of Object.entries(inputs)) {
    out[name] = src$.pipe(
      concatMap((value) =>
        from(gate()).pipe(concatMap((result) => (result === 'stop' ? EMPTY : of(value))))
      )
    )
  }
  return out
}

export function runPassThrough(
  node: FlowNode,
  inputs: Record<string, Observable<unknown>>,
  emit: (port: string, value: unknown) => void,
  complete: () => void
): Subscription {
  const inName = inputPorts(node)[0]?.name ?? 'in'
  const outName = primaryOutputName(node)
  const src$ = inputs[inName]
  if (!src$) {
    complete()
    return new Subscription()
  }
  return src$.pipe(finalize(() => complete())).subscribe({
    next: (v) => emit(outName, v),
    error: () => complete(),
  })
}

export function adaptExecuteToStream(
  node: FlowNode,
  def: FlowBlockDefinition,
  ctx: FlowBlockStreamCtx,
  options: {
    onBeforeExecute: () => Promise<'continue' | 'stop'>
    onResult: (result: FlowNodeResult) => void
    onError: (err: unknown) => void
    /** Node failed but emitted on `error` — do not abort the whole run. */
    onSoftError?: (err: unknown) => void
    /** Source nodes (no inputs) wait for this kick after the graph is wired. */
    start$?: Observable<unknown>
  }
): Subscription {
  if (!def.execute) {
    return runPassThrough(node, ctx.inputs, ctx.emit, () => ctx.complete())
  }

  const ports = inputPorts(node)
  const primaryIn = ports[0]
  const trigger$: Observable<unknown> =
    ports.length === 0
      ? (options.start$ ?? of(undefined))
      : ports.length === 1 && primaryIn
        ? (ctx.inputs[primaryIn.name] ?? of())
        : merge(...ports.map((p) => ctx.inputs[p.name] ?? of()))

  const execute = def.execute
  return trigger$
    .pipe(
      concatMap(async (inbound) => {
        if (ctx.host.control.isStopRequested()) throw new Error('__FLOW_STOPPED__')
        const portState = portsWithPrimaryInbound(node, ctx.refreshPorts(), inbound)
        const gate = await options.onBeforeExecute()
        if (gate === 'stop') throw new Error('__FLOW_STOPPED__')

        const execCtx: FlowBlockExecCtx = {
          resolveStr: ctx.resolveStr,
          evaluateBindings: () => ({
            ...ctx.evaluateBindings(),
            input: portState.input,
            inputs: portState.inputs,
          }),
          host: ctx.host,
          vars: ctx.vars,
          nodeOutputs: ctx.nodeOutputs,
          currentItem: ctx.getItem(),
          currentIndex: ctx.getIndex(),
          ports: portState,
          log: ctx.log,
          getTimingSnapshot: ctx.getTimingSnapshot,
        }

        try {
          const result = await execute(node, execCtx)

          if (result.kind === 'for') {
            const items = result.items
            ctx.emit('items', items)
            for (let i = 0; i < items.length; i++) {
              ctx.setItem(items[i])
              ctx.setIndex(i)
              ctx.emit('item', items[i])
              ctx.emit('index', i)
            }
            ctx.setItem(undefined)
            ctx.setIndex(0)
            ctx.emit('items', items)
            ctx.emit('done', items)
            options.onResult(
              buildForLoopResult(node, portState, {
                index: items.length,
                items,
                done: items,
              })
            )
            return
          }

          if (result.kind === 'branch') {
            const v =
              result.result[result.handle] !== undefined
                ? result.result[result.handle]
                : primaryNodeValue(result.result)
            ctx.emit(result.handle, v)
            options.onResult(result.result)
            return
          }

          for (const p of outputPorts(node)) {
            if (p.name === 'error') continue
            if (p.name in result.result && result.result[p.name] !== undefined) {
              ctx.emit(p.name, result.result[p.name])
            }
          }
          const primary = primaryOutputName(node)
          if (
            primary !== 'error' &&
            result.result.output[0] !== undefined &&
            !(primary in result.result)
          ) {
            ctx.emit(primary, result.result.output[0])
          }
          if (result.handle && result.handle !== 'default' && result.handle !== 'error') {
            const v =
              result.result[result.handle] !== undefined
                ? result.result[result.handle]
                : primaryNodeValue(result.result)
            ctx.emit(result.handle, v)
          }
          options.onResult(result.result)
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err)
          if (message === '__FLOW_STOPPED__') throw err
          if (hasErrorOutputPort(node)) {
            const payload = flowErrorPayload(err)
            const result = wrapSingleOutput(node, payload, portState, FLOW_ERROR_PORT_NAME)
            result.error = payload.message
            ctx.emit(FLOW_ERROR_PORT_NAME, payload)
            options.onResult(result)
            options.onSoftError?.(err)
            return
          }
          throw err
        }
      }),
      finalize(() => ctx.complete())
    )
    .subscribe({
      error: (err) => options.onError(err),
    })
}

export function forBodyTargets(doc: FlowDocument, nodeId: string): string[] {
  const bodyHandles = new Set(['item', 'index', 'items'])
  const seen = new Set<string>()
  const targets: string[] = []
  for (const e of doc.edges) {
    if (e.source !== nodeId) continue
    const handle = e.sourceHandle || 'item'
    if (!bodyHandles.has(handle)) continue
    if (seen.has(e.target)) continue
    seen.add(e.target)
    targets.push(e.target)
  }
  return targets
}

/**
 * Wait for the next emission on each body target's primary output.
 * Callers must subscribe (this promise) before emitting the loop item.
 */
export function waitForBodyEmissions(
  doc: FlowDocument,
  bodyTargetIds: string[],
  outputSubjects: PortSubjects
): Promise<unknown[]> {
  const nodeById = new Map(doc.nodes.map((n) => [n.id, n]))
  return Promise.all(
    bodyTargetIds.map(
      (id) =>
        new Promise<unknown>((resolve, reject) => {
          const node = nodeById.get(id)
          const port = node ? primaryOutputName(node) : 'stdout'
          const subj = outputSubjects.get(id)?.get(port)
          if (!subj || subj.closed || subj.isStopped) {
            resolve(undefined)
            return
          }
          const sub = subj.subscribe({
            next: (v) => {
              sub.unsubscribe()
              resolve(v)
            },
            error: (err) => {
              sub.unsubscribe()
              reject(err)
            },
            complete: () => {
              sub.unsubscribe()
              resolve(undefined)
            },
          })
        })
    )
  )
}

export function buildSnapshot(
  node: FlowNode,
  latestInputs: LatestInputs,
  latestOutputs: LatestOutputs
): FlowNodeResult {
  const ports = portsFromLatest(node, latestInputs)
  const outs = outputPorts(node)
  const outMap = latestOutputs.get(node.id)
  const ordered = outs.map((p) => outMap?.get(p.name))
  return buildNodeResult({
    node,
    input: ports.input,
    inputs: ports.inputs,
    outputValues: ordered,
  })
}

export function isNodeExecutable(node: FlowNode): boolean {
  if (node.data.disabled || node.type === 'note') return false
  return isExecutableFlowNodeType(node.type)
}

export function getBlockOrThrow(type: string): FlowBlockDefinition {
  const def = getFlowBlock(type)
  if (!def) throw new Error(`Unsupported or non-executable flow block: ${type}`)
  return def
}
