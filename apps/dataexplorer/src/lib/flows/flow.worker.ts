import { runtimeLogRetentionLimit } from '../log-retention'
import {
  DryRunShadow,
  dryRunSummaryDetails,
  emptyDryRunTotals,
  formatDryRunSummary,
  handleDryRunIo,
} from './dry-run-io'
import { dryRunLogData } from './dry-run-log'
import type { FlowWorkerFromMain, FlowWorkerToMain } from './flow-worker-protocol'
import { createRunnerControl, type RunnerHost, runFlowDocument } from './runner'
import { toWorkerProgressState } from './slim-run-state'
import type { FlowIoRequest, FlowIoResponse, FlowRunLogEntry, FlowRunState } from './types'
import { upsertRunLog } from './verbose-log'

import './blocks'

const pendingIo = new Map<string, (res: FlowIoResponse) => void>()
const control = createRunnerControl()
let stubSeq = 0
let dryRun = false
let dryShadow = new DryRunShadow()
let dryTotals = emptyDryRunTotals()
let runLog: FlowRunLogEntry[] = []
let logLimit = Number.POSITIVE_INFINITY

function cloneForWorker<T>(value: T): T {
  try {
    return structuredClone(value)
  } catch {
    return JSON.parse(JSON.stringify(value)) as T
  }
}

function post(msg: FlowWorkerToMain) {
  try {
    self.postMessage(msg)
  } catch {
    try {
      self.postMessage(cloneForWorker(msg))
    } catch {
      /* skip uncloneable progress/log rather than posting a string */
    }
  }
}

function invokeOnMain(
  request: Omit<FlowIoRequest, 'id'> & { id?: string }
): Promise<FlowIoResponse> {
  const id = request.id ?? `io-${Date.now()}-${Math.random().toString(36).slice(2)}`
  const full = { ...request, id }
  return new Promise((resolve) => {
    pendingIo.set(id, resolve)
    post({ type: 'io', id, request: full })
  })
}

const host: RunnerHost = {
  invokeIo: async (request) => {
    const id = request.id ?? `io-${Date.now()}`
    const full = { ...request, id } as FlowIoRequest
    if (!dryRun) return invokeOnMain(full)
    return handleDryRunIo(full, {
      shadow: dryShadow,
      totals: dryTotals,
      log: (message, data) => {
        host.onLog({ nodeId: null, level: 'info', message, data })
      },
      realIo: invokeOnMain,
      nextStubIndex: (count) => {
        const start = stubSeq
        stubSeq += count
        return start
      },
    })
  },
  onProgress: (partial) => {
    post({
      type: 'progress',
      state: toWorkerProgressState(partial as Record<string, unknown>) as Partial<FlowRunState>,
    })
  },
  onLog: (entry) => {
    const next: FlowRunLogEntry = {
      id: entry.id ?? `log-${Date.now()}-${runLog.length}`,
      at: entry.at ?? Date.now(),
      nodeId: entry.nodeId,
      level: entry.level,
      message: entry.message,
      data: entry.data === undefined ? undefined : cloneForWorker(entry.data),
    }
    runLog = upsertRunLog(runLog, next, logLimit)
    post({ type: 'log', entry: next })
  },
  control,
  yieldTick: async () => {
    await new Promise<void>((r) => setTimeout(r, 0))
  },
}

function onMessage(event: MessageEvent<FlowWorkerFromMain>) {
  const msg = event.data
  if (msg.type === 'ioResult') {
    pendingIo.get(msg.id)?.(msg.response)
    pendingIo.delete(msg.id)
    return
  }
  if (msg.type === 'pause') {
    control.pause()
    return
  }
  if (msg.type === 'resume') {
    control.resume()
    return
  }
  if (msg.type === 'stop') {
    control.stop()
    return
  }
  if (msg.type === 'step') {
    control.stepOnce()
    return
  }
  if (msg.type === 'setBreakpointsActive') {
    control.setBreakpointsActive(msg.active)
    return
  }
  if (msg.type !== 'start') return

  dryRun = Boolean(msg.dryRun)
  const verbose = Boolean(msg.verbose)
  stubSeq = 0
  dryShadow = new DryRunShadow()
  dryTotals = emptyDryRunTotals()
  logLimit = runtimeLogRetentionLimit(typeof msg.logLimit === 'number' ? msg.logLimit : 0)
  runLog = (msg.seedLog ?? []).slice(-logLimit)
  control.setBreakpointsActive(msg.breakpointsActive !== false)
  if (dryRun) {
    host.onLog({
      nodeId: null,
      level: 'info',
      message: '[dry-run] nothing will be written',
      data: dryRunLogData('banner'),
    })
  }

  void runFlowDocument(msg.doc, host, {
    runId: msg.runId,
    env: msg.env,
    inputs: msg.inputs,
    verbose,
  }).then((result) => {
    if (dryRun) {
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
    post({ type: 'done', status: result.status, error: result.error, log: runLog })
  })
}

self.addEventListener('message', onMessage)
post({ type: 'ready' })
