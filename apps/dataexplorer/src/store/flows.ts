import { create } from 'zustand'
import {
  cloneFlowDocument,
  createEmptyFlowDocument,
  createFlowTemplate,
  type FlowTemplateKind,
  flowRequiresClientRunner,
  getFlowLocalRunBlockReason,
  layoutFlowDocumentHorizontal,
  parseFlowDocument,
  serializeFlowDocument,
  startFlowSession,
} from '~/lib/flows'
import {
  detectFlowRunner,
  pauseServerFlow,
  pollServerFlowStatus,
  resumeServerFlow,
  startServerFlowRun,
  stopServerFlow,
} from '~/lib/flows/server-runner'
import type { FlowDocument, FlowRunLogEntry, FlowRunState } from '~/lib/flows/types'
import { clampLogRetentionLimit, DEFAULT_LOG_RETENTION_LIMIT } from '~/lib/log-retention'
import { getFlowsUi, getSavedFlows, saveFlowsUi, saveSavedFlows } from '~/lib/storage'
import { useSettingsStore } from '~/store/settings'

type FlowSessionHandle = ReturnType<typeof startFlowSession>

type FlowsState = {
  flows: FlowDocument[]
  selectedFlowId: string | null
  dirty: boolean
  /** False until the first `hydrate()` from storage (avoids empty-state flash). */
  hydrated: boolean
  run: FlowRunState | null
  /** True after user started a run this session (footer visibility). */
  hasRunSession: boolean
  /** When false, node breakpoints are skipped (step-over still pauses). */
  breakpointsActive: boolean
  /** When true, canvas pans to and highlights the executing block. */
  followCurrentStep: boolean
  /** When true, clear the run log at the start of each new run. */
  clearLogsBeforeRun: boolean
  _session: FlowSessionHandle | null

  hydrate: () => void
  persist: () => void
  selectFlow: (id: string | null) => void
  upsertFlow: (doc: FlowDocument) => void
  updateSelectedFlow: (updater: (doc: FlowDocument) => FlowDocument) => void
  deleteFlow: (id: string) => void
  clearFlows: () => void
  createFlow: (name?: string) => string
  duplicateFlow: (id: string) => string | null
  updateFlowMeta: (id: string, meta: { name?: string; tags?: string[] }) => void
  importFlowJson: (text: string) => { ok: true; id: string } | { ok: false; error: string }
  exportSelectedFlowJson: () => string | null
  addTemplate: (kind: FlowTemplateKind) => Promise<string>

  runSelected: (inputs?: Record<string, unknown>) => void
  runSelectedOnServer: () => Promise<void>
  pauseRun: () => void
  resumeRun: () => void
  stopRun: () => void
  stepRun: () => void
  setBreakpointsActive: (active: boolean) => void
  setFollowCurrentStep: (active: boolean) => void
  setClearLogsBeforeRun: (active: boolean) => void
  clearLogs: () => void
  /** Bump seq so Flows AI chat clears its conversation. */
  clearAiChat: () => void
  clearRun: () => void
  appendLog: (entry: FlowRunLogEntry) => void
  serverRunnerAvailable: boolean | null
  refreshServerRunner: () => Promise<void>
  /** Bumped when logs are cleared so the console can drop REPL output too. */
  logsClearSeq: number
  /** Bumped when the AI dock tab should clear chat history. */
  aiChatClearSeq: number
}

function loadFlows(): FlowDocument[] {
  try {
    const out: FlowDocument[] = []
    for (const f of getSavedFlows()) {
      const parsed = parseFlowDocument(f)
      if (parsed.ok) out.push(parsed.document)
    }
    return out
  } catch {
    return []
  }
}

export const useFlowsStore = create<FlowsState>((set, get) => ({
  flows: [],
  selectedFlowId: null,
  dirty: false,
  hydrated: false,
  run: null,
  hasRunSession: false,
  breakpointsActive: true,
  followCurrentStep: true,
  clearLogsBeforeRun: false,
  logsClearSeq: 0,
  aiChatClearSeq: 0,
  _session: null,
  serverRunnerAvailable: null,

  hydrate: () => {
    const flows = loadFlows()
    const ui = getFlowsUi()
    const selectedFlowId =
      ui.selectedFlowId && flows.some((f) => f.id === ui.selectedFlowId)
        ? ui.selectedFlowId
        : (flows[0]?.id ?? null)
    if (selectedFlowId !== ui.selectedFlowId) {
      saveFlowsUi({ selectedFlowId })
    }
    set({
      flows,
      selectedFlowId,
      dirty: false,
      hydrated: true,
      followCurrentStep: ui.followCurrentStep,
      clearLogsBeforeRun: ui.clearLogsBeforeRun,
    })
  },

  persist: () => {
    saveSavedFlows(get().flows)
    set({ dirty: false })
  },

  selectFlow: (id) => {
    set({ selectedFlowId: id })
    saveFlowsUi({ selectedFlowId: id })
  },

  upsertFlow: (doc) => {
    const flows = [...get().flows]
    const idx = flows.findIndex((f) => f.id === doc.id)
    const next = { ...doc, updatedAt: new Date().toISOString() }
    if (idx >= 0) flows[idx] = next
    else flows.unshift(next)
    set({ flows, selectedFlowId: next.id, dirty: true })
    saveSavedFlows(flows)
    saveFlowsUi({ selectedFlowId: next.id })
    set({ dirty: false })
  },

  updateSelectedFlow: (updater) => {
    const { flows, selectedFlowId } = get()
    if (!selectedFlowId) return
    const idx = flows.findIndex((f) => f.id === selectedFlowId)
    if (idx < 0) return
    const next = { ...updater(flows[idx]), updatedAt: new Date().toISOString() }
    const copy = [...flows]
    copy[idx] = next
    set({ flows: copy, dirty: true })
    saveSavedFlows(copy)
    set({ dirty: false })
  },

  deleteFlow: (id) => {
    const flows = get().flows.filter((f) => f.id !== id)
    const selectedFlowId =
      get().selectedFlowId === id ? (flows[0]?.id ?? null) : get().selectedFlowId
    set({ flows, selectedFlowId })
    saveSavedFlows(flows)
    const ui = getFlowsUi()
    const { [id]: _removed, ...selectedNodeByFlowId } = ui.selectedNodeByFlowId
    const { [id]: _removedWatches, ...watchesByFlowId } = ui.watchesByFlowId
    saveFlowsUi({ selectedFlowId, selectedNodeByFlowId, watchesByFlowId })
  },

  clearFlows: () => {
    set({ flows: [], selectedFlowId: null })
    saveSavedFlows([])
    saveFlowsUi({ selectedFlowId: null, selectedNodeByFlowId: {}, watchesByFlowId: {} })
  },

  createFlow: (name) => {
    const doc = createEmptyFlowDocument({ name })
    get().upsertFlow(doc)
    return doc.id
  },

  duplicateFlow: (id) => {
    const doc = get().flows.find((f) => f.id === id)
    if (!doc) return null
    const copy = cloneFlowDocument(doc)
    get().upsertFlow(copy)
    return copy.id
  },

  updateFlowMeta: (id, meta) => {
    const flows = [...get().flows]
    const idx = flows.findIndex((f) => f.id === id)
    if (idx < 0) return
    const name = meta.name?.trim()
    const next: FlowDocument = {
      ...flows[idx],
      ...(name ? { name } : {}),
      ...(meta.tags !== undefined ? { tags: meta.tags } : {}),
      updatedAt: new Date().toISOString(),
    }
    flows[idx] = next
    set({ flows, dirty: true })
    saveSavedFlows(flows)
    set({ dirty: false })
  },

  importFlowJson: (text) => {
    try {
      const parsed = parseFlowDocument(JSON.parse(text))
      if (!parsed.ok) return { ok: false, error: parsed.error }
      const doc = {
        ...parsed.document,
        id:
          typeof crypto !== 'undefined' && 'randomUUID' in crypto
            ? crypto.randomUUID()
            : `flow-${Date.now()}`,
        updatedAt: new Date().toISOString(),
      }
      get().upsertFlow(doc)
      return { ok: true, id: doc.id }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) }
    }
  },

  exportSelectedFlowJson: () => {
    const doc = get().flows.find((f) => f.id === get().selectedFlowId)
    if (!doc) return null
    return serializeFlowDocument(doc)
  },

  addTemplate: async (kind) => {
    const base = createFlowTemplate(kind)
    const layouted = layoutFlowDocumentHorizontal(base)
    const withId = {
      ...layouted,
      id:
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `flow-${Date.now()}`,
      updatedAt: new Date().toISOString(),
    }
    get().upsertFlow(withId)
    return withId.id
  },

  runSelected: (inputs) => {
    const doc = get().flows.find((f) => f.id === get().selectedFlowId)
    if (!doc) return
    if (getFlowLocalRunBlockReason(doc)) return
    get()._session?.stop()
    const logLimit = clampLogRetentionLimit(
      useSettingsStore.getState().flowLogsLimit,
      DEFAULT_LOG_RETENTION_LIMIT
    )
    const seedLog = get().clearLogsBeforeRun ? [] : (get().run?.log ?? []).slice(-logLimit)
    const session = startFlowSession(
      doc,
      {
        onState: (run) => set({ run, hasRunSession: true }),
        onLog: () => {
          /* log is already in run.log via session */
        },
      },
      { inputs, breakpointsActive: get().breakpointsActive, seedLog, logLimit }
    )
    set({
      _session: session,
      hasRunSession: true,
      ...(get().clearLogsBeforeRun ? { logsClearSeq: get().logsClearSeq + 1 } : {}),
    })
    void session.done.then(() => {
      if (get()._session?.runId === session.runId) {
        set({ _session: null })
      }
    })
  },

  runSelectedOnServer: async () => {
    const doc = get().flows.find((f) => f.id === get().selectedFlowId)
    if (!doc) return
    if (flowRequiresClientRunner(doc)) return
    get()._session?.stop()
    set({ _session: null })
    const logLimit = clampLogRetentionLimit(
      useSettingsStore.getState().flowLogsLimit,
      DEFAULT_LOG_RETENTION_LIMIT
    )
    const clearBefore = get().clearLogsBeforeRun
    const seedLog = clearBefore ? [] : (get().run?.log ?? []).slice(-logLimit)
    const started = await startServerFlowRun(doc)
    if (!started.ok) {
      set({
        hasRunSession: true,
        ...(clearBefore ? { logsClearSeq: get().logsClearSeq + 1 } : {}),
        run: {
          runId: `server-${Date.now()}`,
          flowId: doc.id,
          flowName: doc.name,
          status: 'error',
          currentNodeId: null,
          currentNodeName: null,
          completed: 0,
          total: doc.nodes.length,
          nodeStatus: {},
          startedAt: Date.now(),
          error: started.error,
          log: seedLog,
          nodeOutputs: {},
        },
      })
      return
    }
    const runId = `server-${Date.now()}`
    set({
      hasRunSession: true,
      ...(clearBefore ? { logsClearSeq: get().logsClearSeq + 1 } : {}),
      run: {
        runId,
        flowId: doc.id,
        flowName: doc.name,
        status: 'running',
        currentNodeId: null,
        currentNodeName: null,
        completed: 0,
        total: doc.nodes.length,
        nodeStatus: {},
        startedAt: Date.now(),
        log: seedLog,
        nodeOutputs: {},
      },
    })
    const poll = async () => {
      while (get().run?.runId === runId) {
        const status = await pollServerFlowStatus()
        if (!status) break
        const done = !status.running
        set({
          run: {
            ...(get().run as FlowRunState),
            status: status.paused ? 'paused' : done ? (status.error ? 'error' : 'done') : 'running',
            currentNodeId: status.currentNodeId ?? null,
            currentNodeName: status.subTask ?? null,
            completed: status.completed ?? 0,
            total: status.total ?? 0,
            error: status.error,
          },
        })
        if (done) break
        await new Promise((r) => setTimeout(r, 500))
      }
    }
    void poll()
  },

  refreshServerRunner: async () => {
    const available = await detectFlowRunner()
    set({ serverRunnerAvailable: available })
  },

  pauseRun: () => {
    if (get()._session) get()._session?.pause()
    else void pauseServerFlow()
  },
  resumeRun: () => {
    if (get()._session) get()._session?.resume()
    else void resumeServerFlow()
  },
  stopRun: () => {
    if (get()._session) get()._session?.stop()
    else void stopServerFlow()
  },
  stepRun: () => get()._session?.step(),
  setBreakpointsActive: (active) => {
    get()._session?.setBreakpointsActive(active)
    set({ breakpointsActive: active })
  },
  setFollowCurrentStep: (active) => {
    set({ followCurrentStep: active })
    saveFlowsUi({ followCurrentStep: active })
  },
  setClearLogsBeforeRun: (active) => {
    set({ clearLogsBeforeRun: active })
    saveFlowsUi({ clearLogsBeforeRun: active })
  },
  clearLogs: () => {
    const run = get().run
    set({
      logsClearSeq: get().logsClearSeq + 1,
      run: run ? { ...run, log: [] } : run,
    })
  },
  clearAiChat: () => {
    set({ aiChatClearSeq: get().aiChatClearSeq + 1 })
  },
  clearRun: () => set({ run: null, hasRunSession: false }),
  appendLog: () => {},
}))

export function useActiveFlow(): FlowDocument | null {
  return useFlowsStore((s) => s.flows.find((f) => f.id === s.selectedFlowId) ?? null)
}

export function useFlowRun(): FlowRunState | null {
  return useFlowsStore((s) => s.run)
}

export function useFlowIsRunning(): boolean {
  return useFlowsStore((s) => {
    const st = s.run?.status
    return st === 'running' || st === 'pausing' || st === 'paused' || st === 'stopping'
  })
}

export function selectedFlowNeedsClient(doc: FlowDocument | null): boolean {
  return doc ? flowRequiresClientRunner(doc) : false
}
