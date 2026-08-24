import { api } from '~/lib/api'
import { getActiveEnvMap } from '~/lib/env/runtime'
import { runtimeLogRetentionLimit } from '~/lib/log-retention'
import { countExecutableNodes } from './document'
import {
  DryRunShadow,
  dryRunSummaryDetails,
  emptyDryRunTotals,
  formatDryRunSummary,
  handleDryRunIo,
} from './dry-run-io'
import { dryRunLogData } from './dry-run-log'
import { startFlowSessionOnWorker } from './flow-worker-client'
import { handleFlowIo } from './io-bridge'
import { createRunnerControl, type RunnerHost, runFlowDocument } from './runner'
import { slimRunStatePartial } from './slim-run-state'
import type { FlowDocument, FlowIoRequest, FlowRunLogEntry, FlowRunState } from './types'
import { upsertRunLog } from './verbose-log'

export type FlowSessionCallbacks = {
  onState: (state: FlowRunState) => void
  onLog: (entry: FlowRunLogEntry) => void
}

/**
 * Host a flow run (Web Worker when available, else main thread).
 */
export function startFlowSession(
  doc: FlowDocument,
  callbacks: FlowSessionCallbacks,
  options?: {
    inputs?: Record<string, unknown>
    breakpointsActive?: boolean
    seedLog?: FlowRunLogEntry[]
    logLimit?: number
    dryRun?: boolean
    verbose?: boolean
  }
): {
  pause: () => void
  resume: () => void
  stop: () => void
  step: () => void
  setBreakpointsActive: (active: boolean) => void
  areBreakpointsActive: () => boolean
  runId: string
  done: Promise<void>
} {
  type Session = ReturnType<typeof startMainThreadFlowSession>
  let impl: Session
  let fellBack = false
  let resolveDone: () => void = () => {}
  const done = new Promise<void>((resolve) => {
    resolveDone = resolve
  })

  const workerSession = startFlowSessionOnWorker(doc, callbacks, {
    ...options,
    onLoadError: () => {
      fellBack = true
      impl = startMainThreadFlowSession(doc, callbacks, options)
      void impl.done.then(() => resolveDone())
    },
  })
  impl = workerSession ?? startMainThreadFlowSession(doc, callbacks, options)
  if (workerSession) {
    void workerSession.done.then(() => {
      if (!fellBack) resolveDone()
    })
  } else {
    void impl.done.then(() => resolveDone())
  }

  return {
    get runId() {
      return impl.runId
    },
    pause: () => impl.pause(),
    resume: () => impl.resume(),
    stop: () => impl.stop(),
    step: () => impl.step(),
    setBreakpointsActive: (active) => impl.setBreakpointsActive(active),
    areBreakpointsActive: () => impl.areBreakpointsActive(),
    done,
  }
}

function startMainThreadFlowSession(
  doc: FlowDocument,
  callbacks: FlowSessionCallbacks,
  options?: {
    inputs?: Record<string, unknown>
    breakpointsActive?: boolean
    /** Prior run logs to keep (already truncated to `logLimit`). */
    seedLog?: FlowRunLogEntry[]
    /** Max log entries retained (seed + this run). */
    logLimit?: number
    /** Preview run: log planned writes, do not mutate the datastore. */
    dryRun?: boolean
    /** Per-block pending → inputs/outputs/duration log rows. */
    verbose?: boolean
  }
): {
  pause: () => void
  resume: () => void
  stop: () => void
  step: () => void
  setBreakpointsActive: (active: boolean) => void
  areBreakpointsActive: () => boolean
  runId: string
  done: Promise<void>
} {
  const runId =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `run-${Date.now()}`

  const control = createRunnerControl({ breakpointsActive: options?.breakpointsActive })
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

  let logBuffer: FlowRunLogEntry[] = []
  let logFlushTimer: ReturnType<typeof setTimeout> | null = null

  const pushState = (partial: Partial<FlowRunState>) => {
    state = { ...state, ...partial, nodeStatus: partial.nodeStatus ?? state.nodeStatus }
    callbacks.onState(slimRunStatePartial(state))
  }

  const flushLogs = () => {
    if (logFlushTimer != null) {
      clearTimeout(logFlushTimer)
      logFlushTimer = null
    }
    if (logBuffer.length === 0) return
    const batch = logBuffer
    logBuffer = []
    state = { ...state, log: state.log.concat(batch).slice(-logLimit) }
    for (const entry of batch) callbacks.onLog(entry)
    callbacks.onState(slimRunStatePartial(state))
  }

  const dryRun = Boolean(options?.dryRun)
  const dryShadow = dryRun ? new DryRunShadow() : null
  const dryTotals = dryRun ? emptyDryRunTotals() : null
  let stubSeq = 0

  const host: RunnerHost = {
    invokeIo: async (request) => {
      const id = request.id ?? `io-${Date.now()}`
      const full = { ...(request as FlowIoRequest), id }
      if (!dryRun || !dryShadow || !dryTotals) {
        return handleFlowIo(full)
      }
      return handleDryRunIo(full, {
        shadow: dryShadow,
        totals: dryTotals,
        log: (message, data) => {
          host.onLog({
            nodeId: state.currentNodeId,
            level: 'info',
            message,
            data,
          })
        },
        realIo: handleFlowIo,
        nextStubIndex: (count) => {
          const start = stubSeq
          stubSeq += count
          return start
        },
        countEntities: async (dataClass, filter) => {
          try {
            const page = await api.getEntities(dataClass, {
              top: 1,
              createEntitySet: false,
              filter: filter || undefined,
            })
            const total = Number(page.pagination?.total)
            return Number.isFinite(total) ? total : null
          } catch {
            return null
          }
        },
      })
    },
    onProgress: (partial) => {
      pushState({
        ...partial,
        log: state.log,
      })
    },
    onLog: (entry) => {
      const next: FlowRunLogEntry = {
        id: entry.id ?? `log-${Date.now()}-${state.log.length + logBuffer.length}`,
        at: entry.at ?? Date.now(),
        nodeId: entry.nodeId,
        level: entry.level,
        message: entry.message,
        data: entry.data,
      }
      const buffered = logBuffer.findIndex((item) => item.id === next.id)
      if (buffered >= 0) {
        logBuffer[buffered] = { ...logBuffer[buffered], ...next }
        return
      }
      const existing = state.log.findIndex((item) => item.id === next.id)
      if (existing >= 0) {
        state = { ...state, log: upsertRunLog(state.log, next, logLimit) }
        callbacks.onLog(next)
        callbacks.onState(slimRunStatePartial(state))
        return
      }
      logBuffer.push(next)
      // Batch UI updates — 1k for→log iterations otherwise freeze the dock.
      if (logFlushTimer == null) {
        logFlushTimer = setTimeout(() => {
          logFlushTimer = null
          flushLogs()
        }, 32)
      }
    },
    control,
    yieldTick: async () => {
      await new Promise<void>((r) => {
        if (typeof scheduler !== 'undefined' && 'yield' in scheduler) {
          void (scheduler as { yield: () => Promise<void> }).yield().then(() => r())
        } else {
          setTimeout(r, 0)
        }
      })
    },
  }

  const env = Object.fromEntries(getActiveEnvMap())

  if (dryRun) {
    host.onLog({
      nodeId: null,
      level: 'info',
      message: '[dry-run] nothing will be written',
      data: dryRunLogData('banner'),
    })
  }

  const done = runFlowDocument(doc, host, {
    runId,
    env,
    inputs: options?.inputs,
    verbose: Boolean(options?.verbose),
  }).then((result) => {
    if (dryRun && dryTotals) {
      host.onLog({
        nodeId: null,
        level: 'info',
        message: formatDryRunSummary(dryTotals),
        data: dryRunLogData('summary', {
          create: dryTotals.create,
          delete: dryTotals.delete,
          update: dryTotals.update,
          csv: dryTotals.csv,
          method: dryTotals.method,
          http: dryTotals.http,
          details: dryRunSummaryDetails(dryTotals),
        }),
      })
    }
    flushLogs()
    pushState({
      status: result.status,
      error: result.error,
      currentNodeId: result.status === 'done' ? null : state.currentNodeId,
      log: state.log,
    })
  })

  return {
    runId,
    pause: () => {
      control.pause()
      pushState({ status: 'pausing', pauseReason: 'manual' })
      queueMicrotask(() => {
        if (state.status === 'pausing' || state.status === 'running') {
          pushState({ status: 'paused', pauseReason: 'manual' })
        }
      })
    },
    resume: () => {
      control.resume()
      pushState({ status: 'running', pauseReason: undefined })
    },
    stop: () => {
      control.stop()
      flushLogs()
      pushState({ status: 'stopping', pauseReason: undefined })
    },
    step: () => {
      control.stepOnce()
      pushState({ status: 'running', pauseReason: undefined })
    },
    setBreakpointsActive: (active) => {
      control.setBreakpointsActive(active)
    },
    areBreakpointsActive: () => control.areBreakpointsActive(),
    done,
  }
}
