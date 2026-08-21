import './blocks'
import { getFlowBlock, isExecutableFlowNodeType } from './blocks/registry'
import { countExecutableNodes } from './document'
import {
  buildForLoopResult,
  buildNodeResult,
  defaultPortsForType,
  ensureNodePorts,
  gatherNodeInputs,
  isNodeResult,
  primaryNodeValue,
} from './ports'
import { resolveFlowTemplates } from './templates'
import type {
  FlowDocument,
  FlowEdge,
  FlowIoRequest,
  FlowIoResponse,
  FlowNode,
  FlowNodeResult,
  FlowRunLogEntry,
  FlowRunState,
} from './types'

export type RunnerControl = {
  /** Resolves when pause is released (or stop). */
  waitIfPaused: () => Promise<'continue' | 'stop'>
  isStopRequested: () => boolean
  /**
   * Whether to pause before executing this node.
   * `nodeHasBreakpoint` is the node's persisted breakpoint flag; ignored when breakpoints are deactivated.
   */
  shouldPauseAtBreakpoint: (nodeId: string, nodeHasBreakpoint: boolean) => boolean
  areBreakpointsActive: () => boolean
  requestPause: () => void
}

export type RunnerHost = {
  invokeIo: (request: Omit<FlowIoRequest, 'id'> & { id?: string }) => Promise<FlowIoResponse>
  onProgress: (state: Partial<FlowRunState> & { status?: FlowRunState['status'] }) => void
  onLog: (entry: Omit<FlowRunLogEntry, 'id' | 'at'> & { id?: string; at?: number }) => void
  control: RunnerControl
  /** Yield between nodes so the UI can paint (main-thread fallback). */
  yieldTick?: () => Promise<void>
}

export type RunFlowOptions = {
  runId: string
  env?: Record<string, string>
  /** Initial vars (merged with document.variables). */
  inputs?: Record<string, unknown>
}

function outgoing(doc: FlowDocument, nodeId: string, handle?: string | null): FlowEdge[] {
  const node = nodeById(doc, nodeId)
  const outputs = node?.data.outputs?.length
    ? node.data.outputs
    : defaultPortsForType(node?.type ?? 'log').outputs
  const primary = outputs[0]?.name

  return doc.edges.filter((e) => {
    if (e.source !== nodeId) return false
    if (handle == null || handle === 'default') {
      return (
        !e.sourceHandle ||
        e.sourceHandle === 'default' ||
        (primary != null && e.sourceHandle === primary)
      )
    }
    return e.sourceHandle === handle
  })
}

/** Unique targets driven by for-loop body ports (item / index / items). */
function forBodyTargets(doc: FlowDocument, nodeId: string): string[] {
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

function findStart(doc: FlowDocument): FlowNode | null {
  const manuals = doc.nodes.filter((n) => n.type === 'manual' && !n.data.disabled)
  return manuals[0] ?? doc.nodes.find((n) => !n.data.disabled) ?? null
}

function nodeById(doc: FlowDocument, id: string): FlowNode | undefined {
  return doc.nodes.find((n) => n.id === id)
}

function makeLogId(): string {
  return `log-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

/**
 * Pure DAG interpreter. Side effects go through `host.invokeIo`.
 * Safe to unit-test without DOM / Worker.
 */
export async function runFlowDocument(
  doc: FlowDocument,
  host: RunnerHost,
  options: RunFlowOptions
): Promise<{ status: FlowRunState['status']; error?: string }> {
  const prepared: FlowDocument = {
    ...doc,
    nodes: doc.nodes.map((n) => ensureNodePorts(n)),
  }
  const start = findStart(prepared)
  if (!start) {
    return { status: 'error', error: 'Flow has no start (manual) node' }
  }

  const cycleError = detectIllegalCycle(prepared)
  if (cycleError) {
    return { status: 'error', error: cycleError }
  }

  const vars: Record<string, unknown> = { ...(options.inputs ?? {}) }
  for (const v of prepared.variables ?? []) {
    if (!(v.key in vars)) vars[v.key] = v.value
  }

  const env = { ...(options.env ?? {}) }
  const nodeOutputs: Record<string, FlowNodeResult | unknown> = {}
  const nodeErrors: Record<string, string> = {}
  const nodeStatus: FlowRunState['nodeStatus'] = {}
  for (const n of prepared.nodes) {
    nodeStatus[n.id] = n.data.disabled || n.type === 'note' ? 'skipped' : 'pending'
  }

  let completed = 0
  const total = countExecutableNodes(prepared)
  let currentItem: unknown
  let currentIndex = 0

  const emitProgress = (partial: Partial<FlowRunState>) => {
    host.onProgress({
      runId: options.runId,
      flowId: prepared.id,
      flowName: prepared.name,
      completed,
      total,
      nodeStatus: { ...nodeStatus },
      nodeOutputs: { ...nodeOutputs },
      vars: { ...vars },
      env: { ...env },
      item: currentItem,
      index: currentIndex,
      startedAt: partial.startedAt ?? Date.now(),
      ...partial,
    })
  }

  const log = (
    level: FlowRunLogEntry['level'],
    message: string,
    nodeId: string | null,
    data?: unknown
  ) => {
    host.onLog({
      id: makeLogId(),
      at: Date.now(),
      level,
      message,
      nodeId,
      data,
    })
  }

  const templateContext = (ports?: { input: unknown[]; inputs: Record<string, unknown> }) => ({
    env,
    vars,
    nodes: nodeOutputs,
    input: ports?.input,
    inputs: ports?.inputs,
    item: currentItem,
    index: currentIndex,
    runId: options.runId,
  })

  const resolveStr = (
    input: string,
    ports?: { input: unknown[]; inputs: Record<string, unknown> }
  ) => resolveFlowTemplates(input, templateContext(ports)).text

  const evaluateBindings = (ports?: { input: unknown[]; inputs: Record<string, unknown> }) => {
    const nodes: Record<string, FlowNodeResult & { error?: string }> = {}
    for (const id of Object.keys({ ...nodeOutputs, ...nodeErrors })) {
      const raw = nodeOutputs[id]
      const base: FlowNodeResult = isNodeResult(raw)
        ? raw
        : {
            output: raw === undefined ? [] : [raw],
            input: [],
            inputs: {},
            ...(raw !== undefined ? { stdout: raw } : {}),
          }
      nodes[id] = {
        ...base,
        error: nodeErrors[id] ?? base.error,
      }
    }
    return {
      env,
      vars,
      nodes,
      input: ports?.input ?? [],
      inputs: ports?.inputs ?? {},
      item: currentItem,
      index: currentIndex,
      files: {
        read: async (template: string) => {
          const res = await host.invokeIo({
            kind: 'filesRead',
            payload: { template: resolveStr(template) },
          })
          if (!res.ok) throw new Error(res.error ?? 'files.read failed')
          return res.result as {
            name: string
            type: string
            text: string
            bytes: Uint8Array
          }
        },
        list: async (template: string) => {
          const res = await host.invokeIo({
            kind: 'filesList',
            payload: { template: resolveStr(template) },
          })
          if (!res.ok) throw new Error(res.error ?? 'files.list failed')
          return res.result as { name: string; path: string; kind: 'file' | 'directory' }[]
        },
      },
    }
  }

  type Frame = { nodeId: string; handle?: string | null }
  const queue: Frame[] = [{ nodeId: start.id }]

  emitProgress({
    status: 'running',
    currentNodeId: start.id,
    currentNodeName: start.data.name,
    startedAt: Date.now(),
  })

  while (queue.length > 0) {
    if (host.control.isStopRequested()) {
      for (const n of prepared.nodes) {
        if (nodeStatus[n.id] === 'pending' || nodeStatus[n.id] === 'running') {
          nodeStatus[n.id] = 'skipped'
        }
      }
      emitProgress({
        status: 'cancelled',
        currentNodeId: null,
        currentNodeName: null,
      })
      return { status: 'cancelled' }
    }

    const gate = await host.control.waitIfPaused()
    if (gate === 'stop') {
      emitProgress({ status: 'cancelled', currentNodeId: null, currentNodeName: null })
      return { status: 'cancelled' }
    }

    const frame = queue.shift()
    if (!frame) break
    const node = nodeById(prepared, frame.nodeId)
    if (!node) continue

    if (node.type === 'note' || node.data.disabled) {
      nodeStatus[node.id] = 'skipped'
      for (const e of outgoing(prepared, node.id)) {
        queue.push({ nodeId: e.target })
      }
      continue
    }

    const ports = gatherNodeInputs(prepared, node, nodeOutputs)

    if (host.control.shouldPauseAtBreakpoint(node.id, Boolean(node.data.breakpoint))) {
      // Publish inputs before pausing so port tooltips can show runtime values.
      nodeOutputs[node.id] = buildNodeResult({
        node,
        input: ports.input,
        inputs: ports.inputs,
        outputValues: [],
      })
      nodeStatus[node.id] = 'paused'
      emitProgress({
        status: 'paused',
        currentNodeId: node.id,
        currentNodeName: node.data.name,
      })
      host.control.requestPause()
      const after = await host.control.waitIfPaused()
      if (after === 'stop') {
        emitProgress({ status: 'cancelled', currentNodeId: null, currentNodeName: null })
        return { status: 'cancelled' }
      }
    }

    // Publish inputs before execute so the run console can evaluate `inputs.*` live.
    nodeOutputs[node.id] = buildNodeResult({
      node,
      input: ports.input,
      inputs: ports.inputs,
      outputValues: [],
    })
    nodeStatus[node.id] = 'running'
    emitProgress({
      status: 'running',
      currentNodeId: node.id,
      currentNodeName: node.data.name,
    })

    try {
      const result = await executeNode(node, {
        resolveStr: (s) => resolveStr(s, ports),
        evaluateBindings: () => evaluateBindings(ports),
        host,
        vars,
        nodeOutputs,
        currentItem,
        currentIndex,
        log,
        ports,
      })

      if (result.kind === 'output') {
        nodeOutputs[node.id] = result.result
        nodeStatus[node.id] = 'done'
        completed += 1
        emitProgress({ status: 'running', completed })
        for (const e of outgoing(prepared, node.id, result.handle ?? 'default')) {
          queue.push({ nodeId: e.target })
        }
      } else if (result.kind === 'branch') {
        nodeOutputs[node.id] = result.result
        nodeStatus[node.id] = 'done'
        completed += 1
        emitProgress({ status: 'running', completed })
        for (const e of outgoing(prepared, node.id, result.handle)) {
          queue.push({ nodeId: e.target })
        }
      } else if (result.kind === 'for') {
        const sourceItems = result.items
        const mapped: unknown[] = []
        nodeStatus[node.id] = 'done'
        completed += 1
        emitProgress({ status: 'running', completed })
        for (let i = 0; i < sourceItems.length; i++) {
          currentItem = sourceItems[i]
          currentIndex = i
          // Publish current item/index/source so wired edges (and templates) see them.
          nodeOutputs[node.id] = buildForLoopResult(node, ports, {
            item: currentItem,
            index: i,
            items: sourceItems,
          })
          const targets = forBodyTargets(prepared, node.id)
          if (targets.length === 0) {
            mapped.push(currentItem)
          } else {
            const values: unknown[] = []
            for (const targetId of targets) {
              values.push(
                await runBranch(prepared, targetId, {
                  host,
                  nodeStatus,
                  nodeOutputs,
                  nodeErrors,
                  vars,
                  env,
                  options,
                  getItem: () => currentItem,
                  getIndex: () => currentIndex,
                  setItem: (v) => {
                    currentItem = v
                  },
                  setIndex: (v) => {
                    currentIndex = v
                  },
                  bumpCompleted: () => {
                    completed += 1
                  },
                  getCompleted: () => completed,
                  total,
                  log,
                  emitProgress,
                  evaluateBindings,
                  resolveStr: (s) => resolveFlowTemplates(s, templateContext(ports)).text,
                })
              )
              if (host.control.isStopRequested()) break
            }
            mapped.push(targets.length === 1 ? values[0] : values)
          }
          if (host.control.isStopRequested()) break
        }
        currentItem = undefined
        currentIndex = 0
        // After the loop, `items` / `done` hold the mapped results (Array.map return).
        nodeOutputs[node.id] = buildForLoopResult(node, ports, {
          index: sourceItems.length,
          items: mapped,
          done: mapped,
        })
        for (const e of outgoing(prepared, node.id, 'done')) {
          queue.push({ nodeId: e.target })
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      if (message === '__FLOW_STOPPED__' || host.control.isStopRequested()) {
        for (const n of prepared.nodes) {
          if (nodeStatus[n.id] === 'pending' || nodeStatus[n.id] === 'running') {
            nodeStatus[n.id] = 'skipped'
          }
        }
        emitProgress({
          status: 'cancelled',
          currentNodeId: null,
          currentNodeName: null,
        })
        return { status: 'cancelled' }
      }
      nodeErrors[node.id] = message
      nodeStatus[node.id] = 'error'
      log('error', message, node.id)
      emitProgress({
        status: 'error',
        currentNodeId: node.id,
        currentNodeName: node.data.name,
        error: message,
      })
      return { status: 'error', error: message }
    }

    if (host.yieldTick) await host.yieldTick()
  }

  emitProgress({
    status: 'done',
    currentNodeId: null,
    currentNodeName: null,
    completed,
  })
  return { status: 'done' }
}

type ExecCtx = {
  resolveStr: (s: string) => string
  evaluateBindings: () => Record<string, unknown>
  host: RunnerHost
  vars: Record<string, unknown>
  nodeOutputs: Record<string, unknown>
  currentItem: unknown
  currentIndex: number
  ports: { input: unknown[]; inputs: Record<string, unknown> }
  log: (
    level: FlowRunLogEntry['level'],
    message: string,
    nodeId: string | null,
    data?: unknown
  ) => void
}

type ExecResult =
  | { kind: 'output'; result: FlowNodeResult; handle?: string }
  | { kind: 'branch'; result: FlowNodeResult; handle: string }
  | { kind: 'for'; result: FlowNodeResult; items: unknown[] }

async function executeNode(node: FlowNode, ctx: ExecCtx): Promise<ExecResult> {
  const def = getFlowBlock(node.type)
  if (!def?.execute) {
    throw new Error(`Unsupported or non-executable flow block: ${node.type}`)
  }
  return def.execute(node, ctx)
}

async function runBranch(
  doc: FlowDocument,
  startId: string,
  ctx: {
    host: RunnerHost
    nodeStatus: FlowRunState['nodeStatus']
    nodeOutputs: Record<string, unknown>
    nodeErrors: Record<string, string>
    vars: Record<string, unknown>
    env: Record<string, string>
    options: RunFlowOptions
    getItem: () => unknown
    getIndex: () => number
    setItem: (v: unknown) => void
    setIndex: (v: number) => void
    bumpCompleted: () => void
    getCompleted: () => number
    total: number
    log: ExecCtx['log']
    emitProgress: (p: Partial<FlowRunState>) => void
    evaluateBindings: (ports?: {
      input: unknown[]
      inputs: Record<string, unknown>
    }) => Record<string, unknown>
    resolveStr: (s: string) => string
  }
): Promise<unknown> {
  const queue = [startId]
  const visited = new Set<string>()
  let lastValue: unknown
  while (queue.length > 0) {
    if (ctx.host.control.isStopRequested()) return lastValue
    const gate = await ctx.host.control.waitIfPaused()
    if (gate === 'stop') return lastValue
    const id = queue.shift()
    if (!id || visited.has(id)) continue
    visited.add(id)
    const node = nodeById(doc, id)
    if (!node || node.data.disabled || node.type === 'note') continue

    const ports = gatherNodeInputs(doc, node, ctx.nodeOutputs)

    if (ctx.host.control.shouldPauseAtBreakpoint(node.id, Boolean(node.data.breakpoint))) {
      ctx.nodeOutputs[node.id] = buildNodeResult({
        node,
        input: ports.input,
        inputs: ports.inputs,
        outputValues: [],
      })
      ctx.nodeStatus[node.id] = 'paused'
      ctx.emitProgress({
        status: 'paused',
        currentNodeId: node.id,
        currentNodeName: node.data.name,
        completed: ctx.getCompleted(),
      })
      ctx.host.control.requestPause()
      const after = await ctx.host.control.waitIfPaused()
      if (after === 'stop') return lastValue
    }

    // Publish inputs before execute so the run console can evaluate `inputs.*` live.
    ctx.nodeOutputs[node.id] = buildNodeResult({
      node,
      input: ports.input,
      inputs: ports.inputs,
      outputValues: [],
    })
    ctx.nodeStatus[node.id] = 'running'
    ctx.emitProgress({
      status: 'running',
      currentNodeId: node.id,
      currentNodeName: node.data.name,
      completed: ctx.getCompleted(),
    })
    try {
      const result = await executeNode(node, {
        resolveStr: (s) =>
          resolveFlowTemplates(s, {
            env: ctx.env,
            vars: ctx.vars,
            nodes: ctx.nodeOutputs,
            input: ports.input,
            inputs: ports.inputs,
            item: ctx.getItem(),
            index: ctx.getIndex(),
            runId: ctx.options.runId,
          }).text,
        evaluateBindings: () => ctx.evaluateBindings(ports),
        host: ctx.host,
        vars: ctx.vars,
        nodeOutputs: ctx.nodeOutputs,
        currentItem: ctx.getItem(),
        currentIndex: ctx.getIndex(),
        log: ctx.log,
        ports,
      })
      if (result.kind === 'for') {
        const sourceItems = result.items
        const mapped: unknown[] = []
        for (let i = 0; i < sourceItems.length; i++) {
          ctx.setItem(sourceItems[i])
          ctx.setIndex(i)
          ctx.nodeOutputs[node.id] = buildForLoopResult(node, ports, {
            item: sourceItems[i],
            index: i,
            items: sourceItems,
          })
          const targets = forBodyTargets(doc, node.id)
          if (targets.length === 0) {
            mapped.push(sourceItems[i])
          } else {
            const values: unknown[] = []
            for (const targetId of targets) {
              values.push(await runBranch(doc, targetId, ctx))
            }
            mapped.push(targets.length === 1 ? values[0] : values)
          }
        }
        ctx.nodeOutputs[node.id] = buildForLoopResult(node, ports, {
          index: sourceItems.length,
          items: mapped,
          done: mapped,
        })
        ctx.nodeStatus[node.id] = 'done'
        if (isExecutableFlowNodeType(node.type)) ctx.bumpCompleted()
        lastValue = mapped
        for (const e of outgoing(doc, node.id, 'done')) {
          queue.push(e.target)
        }
      } else if (result.kind === 'branch') {
        ctx.nodeOutputs[node.id] = result.result
        ctx.nodeStatus[node.id] = 'done'
        if (isExecutableFlowNodeType(node.type)) ctx.bumpCompleted()
        lastValue = primaryNodeValue(result.result)
        for (const e of outgoing(doc, node.id, result.handle)) {
          queue.push(e.target)
        }
      } else {
        ctx.nodeOutputs[node.id] = result.result
        ctx.nodeStatus[node.id] = 'done'
        if (isExecutableFlowNodeType(node.type)) ctx.bumpCompleted()
        lastValue = primaryNodeValue(result.result)
        const handle = result.handle ?? null
        if (handle && handle !== 'default') {
          for (const e of outgoing(doc, node.id, handle)) {
            queue.push(e.target)
          }
        } else {
          // Fan-out: schedule every unique successor (multi-port csv/query, etc.).
          const seen = new Set<string>()
          for (const e of doc.edges) {
            if (e.source !== node.id) continue
            if (seen.has(e.target)) continue
            seen.add(e.target)
            queue.push(e.target)
          }
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      ctx.nodeErrors[node.id] = message
      ctx.nodeStatus[node.id] = 'error'
      throw err
    }
  }
  return lastValue
}

function detectIllegalCycle(doc: FlowDocument): string | null {
  const adj = new Map<string, string[]>()
  for (const n of doc.nodes) adj.set(n.id, [])
  for (const e of doc.edges) {
    // Loop body edges (item/index/items) are not structural cycles of the main graph.
    if (e.sourceHandle === 'item' || e.sourceHandle === 'index' || e.sourceHandle === 'items') {
      continue
    }
    adj.get(e.source)?.push(e.target)
  }
  const visiting = new Set<string>()
  const visited = new Set<string>()
  const dfs = (id: string): boolean => {
    if (visiting.has(id)) return true
    if (visited.has(id)) return false
    visiting.add(id)
    for (const next of adj.get(id) ?? []) {
      if (dfs(next)) return true
    }
    visiting.delete(id)
    visited.add(id)
    return false
  }
  for (const n of doc.nodes) {
    if (dfs(n.id)) return `Cycle detected at node "${n.data.name}" (${n.id})`
  }
  return null
}

export function createRunnerControl(options?: { breakpointsActive?: boolean }): RunnerControl & {
  pause: () => void
  resume: () => void
  stop: () => void
  stepOnce: () => void
  setBreakpointsActive: (active: boolean) => void
} {
  let paused = false
  let stopRequested = false
  let stepMode = false
  let breakpointsActive = options?.breakpointsActive !== false
  let waitResolve: ((v: 'continue' | 'stop') => void) | null = null

  const release = (v: 'continue' | 'stop') => {
    if (waitResolve) {
      waitResolve(v)
      waitResolve = null
    }
  }

  return {
    pause: () => {
      paused = true
    },
    resume: () => {
      paused = false
      stepMode = false
      release('continue')
    },
    stop: () => {
      stopRequested = true
      paused = false
      release('stop')
    },
    stepOnce: () => {
      stepMode = true
      paused = false
      release('continue')
    },
    setBreakpointsActive: (active: boolean) => {
      breakpointsActive = active
    },
    requestPause: () => {
      paused = true
    },
    isStopRequested: () => stopRequested,
    areBreakpointsActive: () => breakpointsActive,
    shouldPauseAtBreakpoint: (_nodeId, nodeHasBreakpoint) =>
      stepMode || (breakpointsActive && nodeHasBreakpoint),
    waitIfPaused: () => {
      if (stopRequested) return Promise.resolve('stop' as const)
      if (!paused) {
        if (stepMode) {
          paused = true
          stepMode = false
        }
        return Promise.resolve('continue' as const)
      }
      return new Promise<'continue' | 'stop'>((resolve) => {
        waitResolve = resolve
      })
    },
  }
}
