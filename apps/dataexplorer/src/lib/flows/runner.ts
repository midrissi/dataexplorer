import './blocks'
import { Subject, Subscription } from 'rxjs'
import { isExecutableFlowNodeType } from './blocks/registry'
import type { FlowBlockStreamCtx } from './blocks/types'
import { countExecutableNodes } from './document'
import { ensureNodePorts, isNodeResult } from './ports'
import {
  adaptExecuteToStream,
  buildInputObservables,
  buildSnapshot,
  completeNodeOutputs,
  createPortSubjects,
  forBodyTargets,
  gateStreamInputs,
  getBlockOrThrow,
  isNodeExecutable,
  type LatestInputs,
  type LatestOutputs,
  portsFromLatest,
  runPassThrough,
  waitForBodyEmissions,
} from './stream-runtime'
import { resolveFlowTemplates } from './templates'
import { buildTimingSnapshot } from './timing'
import type {
  FlowDocument,
  FlowIoRequest,
  FlowIoResponse,
  FlowNode,
  FlowNodeResult,
  FlowRunLogEntry,
  FlowRunState,
} from './types'
import { verboseNodeLogData } from './verbose-log'

export type RunnerControl = {
  waitIfPaused: () => Promise<'continue' | 'stop'>
  isStopRequested: () => boolean
  shouldPauseAtBreakpoint: (nodeId: string, nodeHasBreakpoint: boolean) => boolean
  areBreakpointsActive: () => boolean
  requestPause: () => void
  /** Consume one-shot step mode after stopping at the next node. */
  clearStepMode?: () => void
  /** True after step-over until the next pending node pauses. */
  isStepMode?: () => boolean
}

export type RunnerHost = {
  invokeIo: (request: Omit<FlowIoRequest, 'id'> & { id?: string }) => Promise<FlowIoResponse>
  onProgress: (state: Partial<FlowRunState> & { status?: FlowRunState['status'] }) => void
  onLog: (entry: Omit<FlowRunLogEntry, 'id' | 'at'> & { id?: string; at?: number }) => void
  control: RunnerControl
  yieldTick?: () => Promise<void>
}

export type RunFlowOptions = {
  runId: string
  env?: Record<string, string>
  inputs?: Record<string, unknown>
  /** When set, each block logs a pending row that is updated on completion. */
  verbose?: boolean
}

function findStart(doc: FlowDocument): FlowNode | null {
  const manuals = doc.nodes.filter((n) => n.type === 'manual' && !n.data.disabled)
  return manuals[0] ?? doc.nodes.find((n) => !n.data.disabled) ?? null
}

function nodeById(doc: FlowDocument, id: string): FlowNode | undefined {
  return doc.nodes.find((n) => n.id === id)
}

function makeLogId(seq: number): string {
  return `log-${Date.now()}-${seq}`
}

function detectIllegalCycle(doc: FlowDocument): string | null {
  const adj = new Map<string, string[]>()
  for (const n of doc.nodes) adj.set(n.id, [])
  for (const e of doc.edges) {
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

/**
 * RxJS multi-value flow runner.
 * Each port is a Subject/Observable; edges wire streams; blocks emit and complete.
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

  const runStartedAt = Date.now()
  const timingStarts = new Map<string, number>()
  const timingEnds = new Map<string, number>()
  let logSeq = 0

  const markTimingStart = (nodeId: string) => {
    if (!timingStarts.has(nodeId)) timingStarts.set(nodeId, Date.now())
  }

  const markTimingEnd = (nodeId: string) => {
    if (!timingStarts.has(nodeId)) markTimingStart(nodeId)
    if (!timingEnds.has(nodeId)) timingEnds.set(nodeId, Date.now())
  }

  const buildNodeTimings = (): NonNullable<FlowRunState['nodeTimings']> => {
    const out: NonNullable<FlowRunState['nodeTimings']> = {}
    for (const n of prepared.nodes) {
      const startedAt = timingStarts.get(n.id)
      if (startedAt == null) continue
      const endedAt = timingEnds.get(n.id)
      out[n.id] = {
        startedAt,
        endedAt,
        durationMs: Math.max(0, (endedAt ?? Date.now()) - startedAt),
      }
    }
    return out
  }

  const getTimingSnapshot = () =>
    buildTimingSnapshot({
      runStartedAt,
      nodes: prepared.nodes.map((n) => ({
        id: n.id,
        name: n.data.name || n.id,
        type: n.type,
        status: nodeStatus[n.id] ?? 'pending',
        startedAt: timingStarts.get(n.id),
        endedAt: timingEnds.get(n.id),
      })),
    })

  let completed = 0
  const total = countExecutableNodes(prepared)
  let currentItem: unknown
  let currentIndex = 0
  const failure: { current: { message: string; nodeId: string } | null } = { current: null }
  let runStopped = false
  let lastYieldAt = 0
  let progressTimer: ReturnType<typeof setTimeout> | null = null
  let pendingProgress: Partial<FlowRunState> | null = null

  const flushProgress = () => {
    if (progressTimer != null) {
      clearTimeout(progressTimer)
      progressTimer = null
    }
    const partial = pendingProgress
    pendingProgress = null
    if (!partial) return
    host.onProgress({
      runId: options.runId,
      flowId: prepared.id,
      flowName: prepared.name,
      completed,
      total,
      nodeStatus: { ...nodeStatus },
      nodeTimings: buildNodeTimings(),
      nodeOutputs: { ...nodeOutputs },
      vars: { ...vars },
      env: { ...env },
      item: currentItem,
      index: currentIndex,
      startedAt: partial.startedAt ?? runStartedAt,
      ...partial,
    })
  }

  /** UI progress — throttle high-frequency emits (for loops); flush immediately for lifecycle. */
  const emitProgress = (partial: Partial<FlowRunState>, immediate = false) => {
    pendingProgress = { ...pendingProgress, ...partial }
    if (immediate) {
      flushProgress()
      return
    }
    if (progressTimer != null) return
    progressTimer = setTimeout(() => {
      progressTimer = null
      flushProgress()
    }, 50)
  }

  const maybeYield = async () => {
    if (!host.yieldTick) return
    const now = Date.now()
    if (now - lastYieldAt < 16) return
    lastYieldAt = now
    await host.yieldTick()
  }

  const log = (
    level: FlowRunLogEntry['level'],
    message: string,
    nodeId: string | null,
    data?: unknown
  ) => {
    host.onLog({
      id: makeLogId(++logSeq),
      at: Date.now(),
      level,
      message,
      nodeId,
      data,
    })
  }

  const verboseEnabled = Boolean(options.verbose)
  type VerboseOpen = { id: string; startedAt: number; inputs: unknown; name: string; type: string }
  const verboseOpen = new Map<string, VerboseOpen[]>()

  const shouldVerbose = (node: FlowNode) =>
    verboseEnabled &&
    isNodeExecutable(node) &&
    node.type !== 'manual' &&
    node.type !== 'end' &&
    node.type !== 'note'

  const beginVerbose = (node: FlowNode) => {
    if (!shouldVerbose(node)) return
    const ports = portsFromLatest(node, latestInputs)
    const id = `verbose-${options.runId}-${node.id}-${++logSeq}`
    const startedAt = Date.now()
    const name = node.data.name?.trim() || node.id
    const rec: VerboseOpen = {
      id,
      startedAt,
      inputs: { ...ports.inputs, item: currentItem, index: currentIndex },
      name,
      type: node.type,
    }
    const stack = verboseOpen.get(node.id) ?? []
    stack.push(rec)
    verboseOpen.set(node.id, stack)
    host.onLog({
      id,
      at: startedAt,
      nodeId: node.id,
      level: 'debug',
      message: name,
      data: verboseNodeLogData({
        phase: 'running',
        nodeType: node.type,
        nodeName: name,
        inputs: rec.inputs,
      }),
    })
  }

  const endVerbose = (
    node: FlowNode,
    patch: { phase: 'done' | 'error' | 'cancelled'; outputs?: unknown; error?: string }
  ) => {
    const stack = verboseOpen.get(node.id)
    const rec = stack?.pop()
    if (!rec) return
    const durationMs = Math.max(0, Date.now() - rec.startedAt)
    host.onLog({
      id: rec.id,
      at: rec.startedAt,
      nodeId: node.id,
      level: patch.phase === 'error' ? 'error' : 'debug',
      message: rec.name,
      data: verboseNodeLogData({
        phase: patch.phase,
        nodeType: rec.type,
        nodeName: rec.name,
        inputs: rec.inputs,
        outputs: patch.outputs,
        durationMs,
        error: patch.error,
      }),
    })
  }

  const drainVerbose = (node: FlowNode, phase: 'done' | 'error' | 'cancelled', error?: string) => {
    while ((verboseOpen.get(node.id)?.length ?? 0) > 0) {
      endVerbose(node, {
        phase,
        outputs: latestOutputs.get(node.id)
          ? Object.fromEntries(latestOutputs.get(node.id) ?? [])
          : undefined,
        error,
      })
    }
  }

  const templateContext = (ports?: { input: unknown[]; inputs: Record<string, unknown> }) => ({
    env,
    vars,
    nodes: nodeOutputs,
    input: ports?.input,
    inputs: ports?.inputs,
    item: currentItem !== undefined ? currentItem : (ports?.inputs?.in ?? ports?.input?.[0]),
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
      item: currentItem !== undefined ? currentItem : (ports?.inputs?.in ?? ports?.input?.[0]),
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

  const outputSubjects = createPortSubjects(prepared)
  const latestInputs: LatestInputs = new Map()
  const latestOutputs: LatestOutputs = new Map()
  const inputObservables = buildInputObservables(prepared, outputSubjects, latestInputs)
  const rootSub = new Subscription()
  const completedNodes = new Set<string>()
  const startKick = new Subject<unknown>()

  const markDone = (node: FlowNode) => {
    if (completedNodes.has(node.id)) return
    completedNodes.add(node.id)
    markTimingEnd(node.id)
    if (isNodeExecutable(node) && nodeStatus[node.id] !== 'error') {
      nodeStatus[node.id] = 'done'
      completed += 1
      // Do not force status:'running' — a downstream node may already be paused
      // at a breakpoint (upstream finalize races after the pause emit).
      emitProgress({ completed }, true)
    }
  }

  const publishSnapshot = (node: FlowNode) => {
    nodeOutputs[node.id] = buildSnapshot(node, latestInputs, latestOutputs)
  }

  const makeEmit = (node: FlowNode) => (port: string, value: unknown) => {
    markTimingStart(node.id)
    if (nodeStatus[node.id] === 'pending') nodeStatus[node.id] = 'running'
    let outMap = latestOutputs.get(node.id)
    if (!outMap) {
      outMap = new Map()
      latestOutputs.set(node.id, outMap)
    }
    outMap.set(port, value)
    publishSnapshot(node)
    endVerbose(node, { phase: 'done', outputs: Object.fromEntries(outMap) })
    const subj = outputSubjects.get(node.id)?.get(port)
    if (subj && !subj.isStopped) subj.next(value)
    // Throttled — for loops emit thousands of times; avoid cloning run state each tick.
    // Omit status so a concurrent breakpoint pause is not overwritten to 'running'.
    emitProgress({
      currentNodeId: node.id,
      currentNodeName: node.data.name,
    })
  }

  const makeComplete = (node: FlowNode) => (port?: string) => {
    const outs = outputSubjects.get(node.id)
    if (!outs) return
    if (port) {
      const s = outs.get(port)
      if (s && !s.isStopped) s.complete()
    } else {
      completeNodeOutputs(node, outputSubjects)
    }
    markDone(node)
    drainVerbose(node, 'done')
  }

  const onBeforeExecute = async (node: FlowNode): Promise<'continue' | 'stop'> => {
    if (host.control.isStopRequested()) return 'stop'
    const gate = await host.control.waitIfPaused()
    if (gate === 'stop') return 'stop'

    const ports = portsFromLatest(node, latestInputs)
    const inbound = ports.inputs.in ?? ports.input[0]
    if (inbound !== undefined) currentItem = inbound
    const hitBreakpoint =
      isExecutableFlowNodeType(node.type) &&
      host.control.areBreakpointsActive() &&
      Boolean(node.data.breakpoint)
    const hitStep = Boolean(host.control.isStepMode?.()) && nodeStatus[node.id] === 'pending'
    if (hitBreakpoint || hitStep) {
      const pauseReason = hitBreakpoint ? ('breakpoint' as const) : ('step' as const)
      // One step = stop once at this node; clear so later nodes do not auto-pause.
      host.control.clearStepMode?.()
      nodeOutputs[node.id] = buildSnapshot(node, latestInputs, latestOutputs)
      nodeStatus[node.id] = 'paused'
      if (pauseReason === 'breakpoint') {
        log('info', `Breakpoint · ${node.data.name?.trim() || node.id}`, node.id)
      }
      emitProgress(
        {
          status: 'paused',
          pauseReason,
          currentNodeId: node.id,
          currentNodeName: node.data.name,
        },
        true
      )
      host.control.requestPause()
      const after = await host.control.waitIfPaused()
      if (after === 'stop') return 'stop'
    }

    nodeOutputs[node.id] = {
      ...buildSnapshot(node, latestInputs, latestOutputs),
      input: ports.input,
      inputs: ports.inputs,
    }
    markTimingStart(node.id)
    nodeStatus[node.id] = 'running'
    beginVerbose(node)
    emitProgress({
      status: 'running',
      pauseReason: undefined,
      currentNodeId: node.id,
      currentNodeName: node.data.name,
    })
    await maybeYield()
    return 'continue'
  }

  const fail = (node: FlowNode, err: unknown) => {
    const message = err instanceof Error ? err.message : String(err)
    if (message === '__FLOW_STOPPED__' || host.control.isStopRequested()) {
      runStopped = true
      for (const n of prepared.nodes) {
        completeNodeOutputs(n, outputSubjects)
        drainVerbose(n, 'cancelled')
      }
      return
    }
    nodeErrors[node.id] = message
    markTimingEnd(node.id)
    nodeStatus[node.id] = 'error'
    log('error', message, node.id)
    drainVerbose(node, 'error', message)
    failure.current = { message, nodeId: node.id }
    for (const n of prepared.nodes) completeNodeOutputs(n, outputSubjects)
  }

  for (const node of prepared.nodes) {
    const inputs = inputObservables.get(node.id) ?? {}
    const emit = makeEmit(node)
    const complete = makeComplete(node)

    const streamCtx: FlowBlockStreamCtx = {
      inputs,
      emit,
      complete,
      resolveStr: (s) => resolveStr(s, portsFromLatest(node, latestInputs)),
      evaluateBindings: () => evaluateBindings(portsFromLatest(node, latestInputs)),
      host,
      vars,
      nodeOutputs,
      getItem: () => currentItem,
      getIndex: () => currentIndex,
      setItem: (v) => {
        currentItem = v
      },
      setIndex: (v) => {
        currentIndex = v
      },
      ports: portsFromLatest(node, latestInputs),
      refreshPorts: () => {
        const p = portsFromLatest(node, latestInputs)
        streamCtx.ports = p
        return p
      },
      log,
      getTimingSnapshot,
      waitNextBodyResults: () => {
        const targets = forBodyTargets(prepared, node.id)
        if (targets.length === 0) return null
        return waitForBodyEmissions(prepared, targets, outputSubjects)
      },
      onBeforeExecute: () => onBeforeExecute(node),
    }

    if (node.data.disabled || node.type === 'note') {
      rootSub.add(runPassThrough(node, inputs, emit, () => complete()))
      continue
    }

    const def = getBlockOrThrow(node.type)

    if (def.run) {
      // Gate each inbound emission so step-over / breakpoints apply to operators
      // (Map, Filter, …) the same way as execute-adapted nodes.
      streamCtx.inputs = gateStreamInputs(inputs, () => onBeforeExecute(node))
      // Source `run()` handlers (interval, …) self-start after yielding so other
      // subscribers can attach before the first emission.
      const sub = def.run(node, streamCtx)
      if (sub) rootSub.add(sub)
      continue
    }

    const inPorts = node.data.inputs?.length ? node.data.inputs : (def.defaultPorts().inputs ?? [])
    rootSub.add(
      adaptExecuteToStream(node, def, streamCtx, {
        onBeforeExecute: () => onBeforeExecute(node),
        onResult: (result) => {
          nodeOutputs[node.id] = result
        },
        onSoftError: (err) => {
          const message = err instanceof Error ? err.message : String(err)
          nodeErrors[node.id] = message
          markTimingEnd(node.id)
          nodeStatus[node.id] = 'error'
          log('error', message, node.id)
          drainVerbose(node, 'error', message)
          // Skip nodes that never started (success path). Error-port targets are
          // already `running` (onBeforeExecute ran sync before this callback).
          for (const n of prepared.nodes) {
            if (nodeStatus[n.id] !== 'pending') continue
            nodeStatus[n.id] = 'skipped'
            completeNodeOutputs(n, outputSubjects)
          }
        },
        onError: (err) => fail(node, err),
        start$: inPorts.length === 0 ? startKick : undefined,
      })
    )
  }

  emitProgress({
    status: 'running',
    currentNodeId: start.id,
    currentNodeName: start.data.name,
    startedAt: runStartedAt,
  })

  // Kick source nodes only after every subscriber is wired.
  startKick.next(undefined)
  startKick.complete()

  const subjects = [...outputSubjects.values()].flatMap((m) => [...m.values()])

  await new Promise<void>((resolve) => {
    const check = () => {
      if (failure.current || runStopped || host.control.isStopRequested()) {
        resolve()
        return
      }
      if (subjects.every((s) => s.isStopped)) resolve()
    }
    for (const s of subjects) {
      s.subscribe({ complete: check, error: check })
    }
    queueMicrotask(check)
    const poll = setInterval(check, 16)
    rootSub.add(() => clearInterval(poll))
  })

  rootSub.unsubscribe()

  if (runStopped || host.control.isStopRequested()) {
    for (const n of prepared.nodes) {
      if (nodeStatus[n.id] === 'pending' || nodeStatus[n.id] === 'running') {
        nodeStatus[n.id] = 'skipped'
      }
      completeNodeOutputs(n, outputSubjects)
      drainVerbose(n, 'cancelled')
    }
    emitProgress({ status: 'cancelled', currentNodeId: null, currentNodeName: null }, true)
    return { status: 'cancelled' }
  }

  const failed = failure.current
  if (failed !== null) {
    emitProgress(
      {
        status: 'error',
        currentNodeId: failed.nodeId,
        currentNodeName: nodeById(prepared, failed.nodeId)?.data.name ?? null,
        error: failed.message,
      },
      true
    )
    return { status: 'error', error: failed.message }
  }

  const softErrorId = Object.keys(nodeErrors)[0]
  if (softErrorId) {
    const softMessage = nodeErrors[softErrorId] ?? 'Flow node failed'
    emitProgress(
      {
        status: 'error',
        currentNodeId: softErrorId,
        currentNodeName: nodeById(prepared, softErrorId)?.data.name ?? null,
        error: softMessage,
      },
      true
    )
    return { status: 'error', error: softMessage }
  }

  emitProgress(
    {
      status: 'done',
      currentNodeId: null,
      currentNodeName: null,
      completed,
    },
    true
  )
  return { status: 'done' }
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
  /** When true, pause at the next node before execute (step over). */
  let stepMode = false
  let breakpointsActive = options?.breakpointsActive !== false
  let waitResolvers: Array<(v: 'continue' | 'stop') => void> = []

  const release = (v: 'continue' | 'stop') => {
    const pending = waitResolvers
    waitResolvers = []
    for (const resolve of pending) resolve(v)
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
      stepMode = false
      release('stop')
    },
    stepOnce: () => {
      // Resume current pause, then stop again at the next pending node.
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
    clearStepMode: () => {
      stepMode = false
    },
    isStepMode: () => stepMode,
    isStopRequested: () => stopRequested,
    areBreakpointsActive: () => breakpointsActive,
    shouldPauseAtBreakpoint: (_nodeId, nodeHasBreakpoint) => breakpointsActive && nodeHasBreakpoint,
    waitIfPaused: () => {
      if (stopRequested) return Promise.resolve('stop' as const)
      if (!paused) return Promise.resolve('continue' as const)
      return new Promise<'continue' | 'stop'>((resolve) => {
        waitResolvers.push(resolve)
      })
    },
  }
}
