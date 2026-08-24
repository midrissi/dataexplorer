import { getActiveEnvMap } from '~/lib/env/runtime'
import { runtimeLogRetentionLimit } from '~/lib/log-retention'
import { countExecutableNodes } from './document'
import type { FlowWorkerFromMain, FlowWorkerToMain } from './flow-worker-protocol'
import { handleFlowIo } from './io-bridge'
import { slimRunStatePartial } from './slim-run-state'
import type { FlowDocument, FlowIoRequest, FlowRunLogEntry, FlowRunState } from './types'
import { upsertRunLog } from './verbose-log'

type FlowSessionCallbacks = {
  onState: (state: FlowRunState) => void
  onLog: (entry: FlowRunLogEntry) => void
}

export type FlowWorkerSession = {
  pause: () => void
  resume: () => void
  stop: () => void
  step: () => void
  setBreakpointsActive: (active: boolean) => void
  areBreakpointsActive: () => boolean
  runId: string
  done: Promise<void>
}

function canUseFlowWorker(): boolean {
  return (
    typeof window !== 'undefined' && typeof document !== 'undefined' && typeof Worker === 'function'
  )
}

export function startFlowSessionOnWorker(
  doc: FlowDocument,
  callbacks: FlowSessionCallbacks,
  options?: {
    inputs?: Record<string, unknown>
    breakpointsActive?: boolean
    seedLog?: FlowRunLogEntry[]
    logLimit?: number
    dryRun?: boolean
    verbose?: boolean
    /** Worker module failed to load; caller should run on the main thread. */
    onLoadError?: () => void
  }
): FlowWorkerSession | null {
  if (!canUseFlowWorker()) return null
  let worker: Worker
  try {
    worker = new Worker(new URL('./flow.worker.ts', import.meta.url), { type: 'module' })
  } catch {
    return null
  }

  const runId =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `run-${Date.now()}`
  const startedAt = Date.now()
  const logLimit = runtimeLogRetentionLimit(
    typeof options?.logLimit === 'number' ? options.logLimit : 0
  )
  const seedLog = options?.seedLog ?? []

  let state: FlowRunState = {
    runId,
    flowId: doc.id,
    flowName: doc.name,
    status: 'running',
    currentNodeId: null,
    currentNodeName: null,
    completed: 0,
    total: countExecutableNodes(doc),
    nodeStatus: {},
    startedAt,
    log: seedLog.slice(-logLimit),
    nodeOutputs: {},
    dryRun: Boolean(options?.dryRun),
    verbose: Boolean(options?.verbose),
  }

  const pushState = (partial: Partial<FlowRunState>) => {
    const next: FlowRunState = { ...state, nodeStatus: partial.nodeStatus ?? state.nodeStatus }
    for (const [key, value] of Object.entries(partial)) {
      if (key === 'nodeStatus' || value === undefined) continue
      ;(next as Record<string, unknown>)[key] = value
    }
    state = next
    callbacks.onState(slimRunStatePartial(state))
  }

  let settle: () => void = () => {}
  const done = new Promise<void>((resolve) => {
    settle = resolve
  })

  let ready = false
  let finished = false
  const seenLogIds = new Set(state.log.map((entry) => entry.id))

  const env = Object.fromEntries(getActiveEnvMap())
  const postStart = () => {
    worker.postMessage({
      type: 'start',
      runId,
      doc,
      env,
      inputs: options?.inputs,
      dryRun: Boolean(options?.dryRun),
      verbose: Boolean(options?.verbose),
      breakpointsActive: options?.breakpointsActive,
      seedLog,
      logLimit: Number.isFinite(logLimit) ? logLimit : undefined,
    } satisfies FlowWorkerFromMain)
  }

  const finish = () => {
    if (finished) return
    finished = true
    worker.removeEventListener('message', onMessage)
    worker.terminate()
    settle()
  }

  const onMessage = async (event: MessageEvent<FlowWorkerToMain>) => {
    const msg = event.data
    if (msg.type === 'ready') {
      if (ready) return
      ready = true
      postStart()
      return
    }
    if (msg.type === 'progress') {
      const patch = { ...msg.state }
      delete patch.log
      pushState(patch)
      return
    }
    if (msg.type === 'log') {
      const entry: FlowRunLogEntry = {
        id: msg.entry.id ?? `log-${Date.now()}-${state.log.length}`,
        at: msg.entry.at ?? Date.now(),
        nodeId: msg.entry.nodeId,
        level: msg.entry.level,
        message: msg.entry.message,
        data: msg.entry.data,
      }
      if (seenLogIds.has(entry.id)) {
        state = { ...state, log: upsertRunLog(state.log, entry, logLimit) }
        callbacks.onLog(entry)
        callbacks.onState(slimRunStatePartial(state))
        return
      }
      seenLogIds.add(entry.id)
      state = { ...state, log: upsertRunLog(state.log, entry, logLimit) }
      callbacks.onLog(entry)
      callbacks.onState(slimRunStatePartial(state))
      return
    }
    if (msg.type === 'io') {
      const request = { ...(msg.request as FlowIoRequest), id: msg.id }
      const response = await handleFlowIo(request)
      worker.postMessage({ type: 'ioResult', id: msg.id, response } satisfies FlowWorkerFromMain)
      return
    }
    if (msg.type === 'done') {
      const log = Array.isArray(msg.log) ? msg.log.slice(-logLimit) : state.log
      pushState({
        status: msg.status,
        error: msg.error,
        currentNodeId: msg.status === 'done' ? null : state.currentNodeId,
        log,
      })
      finish()
    }
  }

  worker.addEventListener('message', onMessage)
  worker.addEventListener('error', () => {
    if (finished) return
    if (!ready) {
      finished = true
      worker.terminate()
      options?.onLoadError?.()
      settle()
      return
    }
    pushState({ status: 'error', error: 'Flow worker failed' })
    finish()
  })

  callbacks.onState(slimRunStatePartial(state))

  return {
    runId,
    pause: () => {
      if (finished) return
      worker.postMessage({ type: 'pause' } satisfies FlowWorkerFromMain)
      pushState({ status: 'pausing', pauseReason: 'manual' })
    },
    resume: () => {
      if (finished) return
      worker.postMessage({ type: 'resume' } satisfies FlowWorkerFromMain)
      pushState({ status: 'running', pauseReason: undefined })
    },
    stop: () => {
      if (finished) return
      worker.postMessage({ type: 'stop' } satisfies FlowWorkerFromMain)
      pushState({ status: 'stopping', pauseReason: undefined })
    },
    step: () => {
      if (finished) return
      worker.postMessage({ type: 'step' } satisfies FlowWorkerFromMain)
      pushState({ status: 'running', pauseReason: undefined })
    },
    setBreakpointsActive: (active) => {
      if (finished) return
      worker.postMessage({ type: 'setBreakpointsActive', active } satisfies FlowWorkerFromMain)
    },
    areBreakpointsActive: () => true,
    done,
  }
}
