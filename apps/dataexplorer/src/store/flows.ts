import { create } from 'zustand'
import {
  cloneFlowDocument,
  createEmptyFlowDocument,
  createFlowTemplate,
  type FlowFileSource,
  type FlowFileStatus,
  type FlowTemplateKind,
  findFlowIdByFileSource,
  flowRequiresClientRunner,
  getFlowLocalRunBlockReason,
  isFlowFileRef,
  layoutFlowDocumentHorizontal,
  parseFlowDocument,
  parseFlowFileRefToken,
  persistFlowEntries,
  readFlowFileSnapshot,
  serializeFlowDocument,
  startFlowSession,
  trustedFlowFileExists,
  writeFlowDocumentToTrustedFile,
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
import {
  clampLogRetentionLimit,
  DEFAULT_LOG_RETENTION_LIMIT,
  retainLastLogEntries,
} from '~/lib/log-retention'
import { getFlowsUi, getSavedFlows, saveFlowsUi, saveSavedFlows } from '~/lib/storage'
import {
  absolutePathForFileRef,
  removeTrustedPath,
  withoutTrustedFileIoLog,
} from '~/lib/trusted-folders'
import { getTrustedFolderFsAPI } from '~/lib/trusted-folders/fs-api'
import { useSettingsStore } from '~/store/settings'
import { useTrustedFoldersStore } from '~/store/trusted-folders'

type FlowSessionHandle = ReturnType<typeof startFlowSession>

export const FILE_WRITE_DEBOUNCE_MS = 400
/** Ignore disk-change reloads shortly after we wrote the same file (watch/mtime bounce). */
export const FILE_RELOAD_IGNORE_AFTER_WRITE_MS = 800

let fileWriteTimer: ReturnType<typeof setTimeout> | null = null
const pendingFileWriteIds = new Set<string>()
let visibilityFlushBound = false
let hydrateInFlight: Promise<void> | null = null

type FlowFileFingerprint = { hash: string; size: number; mtime: number | null }
const fileFingerprints = new Map<string, FlowFileFingerprint>()
const reloadIgnoreUntil = new Map<string, number>()
const reloadInFlight = new Set<string>()

function rememberFileFingerprint(id: string, fingerprint: FlowFileFingerprint) {
  fileFingerprints.set(id, fingerprint)
}

function forgetFileFingerprint(id: string) {
  fileFingerprints.delete(id)
  reloadIgnoreUntil.delete(id)
  reloadInFlight.delete(id)
}

function markOwnFileWrite(id: string, fingerprint: FlowFileFingerprint) {
  rememberFileFingerprint(id, fingerprint)
  reloadIgnoreUntil.set(id, Date.now() + FILE_RELOAD_IGNORE_AFTER_WRITE_MS)
}

async function mtimeForSource(
  source: FlowFileSource
): Promise<{ mtime: number | null; size: number } | null> {
  const fs = getTrustedFolderFsAPI()
  if (!fs?.statPath) return null
  try {
    const absolute = absolutePathForFileRef(trustedFolders(), source.alias, source.relativePath)
    const stat = await fs.statPath(absolute)
    return { mtime: stat.modifiedMs, size: stat.size }
  } catch {
    return null
  }
}

function trustedFolders() {
  return useTrustedFoldersStore.getState().getFolders()
}

function persistFlows(flows: FlowDocument[], fileSources: Record<string, FlowFileSource>) {
  saveSavedFlows(persistFlowEntries(flows, fileSources))
}

function bindFileWriteFlush() {
  if (visibilityFlushBound || typeof document === 'undefined') return
  visibilityFlushBound = true
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void flushPendingFlowFileWrites()
    else void useFlowsStore.getState().refreshFileStatuses()
  })
  window.addEventListener('focus', () => {
    void useFlowsStore.getState().refreshFileStatuses()
  })
  window.addEventListener('pagehide', () => {
    void flushPendingFlowFileWrites()
  })
}

export async function flushPendingFlowFileWrites(): Promise<void> {
  if (fileWriteTimer) {
    clearTimeout(fileWriteTimer)
    fileWriteTimer = null
  }
  const ids = [...pendingFileWriteIds]
  pendingFileWriteIds.clear()
  if (ids.length === 0) return
  const state = useFlowsStore.getState()
  const folders = trustedFolders()
  for (const id of ids) {
    const doc = state.flows.find((flow) => flow.id === id)
    const source = state.fileSources[id]
    if (!doc || !source) continue
    try {
      if (getTrustedFolderFsAPI()?.statPath) {
        const exists = await trustedFlowFileExists(source, folders)
        if (!exists) {
          useFlowsStore.setState((current) => ({
            fileStatus: { ...current.fileStatus, [id]: 'error' },
          }))
          continue
        }
      }
      const prevFp = fileFingerprints.get(id)
      if (prevFp) {
        const stat = await mtimeForSource(source)
        if (
          stat &&
          prevFp.mtime != null &&
          stat.mtime === prevFp.mtime &&
          stat.size === prevFp.size
        ) {
          /* disk unchanged — still write our in-memory doc */
        } else {
          try {
            const disk = await withoutTrustedFileIoLog(() => readFlowFileSnapshot(source, folders))
            if (disk.hash !== prevFp.hash) {
              continue
            }
          } catch {
            /* missing/unreadable — existing error path below on write */
          }
        }
      }
      const written = await writeFlowDocumentToTrustedFile(doc, source, folders)
      const stat = await mtimeForSource(source)
      markOwnFileWrite(id, { hash: written.hash, size: written.size, mtime: stat?.mtime ?? null })
    } catch {
      useFlowsStore.setState((current) => ({
        fileStatus: { ...current.fileStatus, [id]: 'error' },
      }))
    }
  }
}

function scheduleFileWrite(id: string) {
  pendingFileWriteIds.add(id)
  if (fileWriteTimer) clearTimeout(fileWriteTimer)
  fileWriteTimer = setTimeout(() => {
    fileWriteTimer = null
    void flushPendingFlowFileWrites()
  }, FILE_WRITE_DEBOUNCE_MS)
}

function cancelFileWrite(id: string) {
  pendingFileWriteIds.delete(id)
}

type FlowsState = {
  flows: FlowDocument[]
  fileSources: Record<string, FlowFileSource>
  fileStatus: Record<string, FlowFileStatus>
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

  hydrate: () => Promise<void>
  persist: () => void
  selectFlow: (id: string | null) => void
  upsertFlow: (doc: FlowDocument) => void
  updateSelectedFlow: (updater: (doc: FlowDocument) => FlowDocument) => void
  deleteFlow: (id: string) => void
  deleteFlowFile: (id: string) => Promise<{ ok: true } | { ok: false; error: string }>
  clearFlows: () => void
  createFlow: (name?: string) => string
  duplicateFlow: (id: string) => string | null
  updateFlowMeta: (id: string, meta: { name?: string; tags?: string[] }) => void
  importFlowJson: (text: string) => { ok: true; id: string } | { ok: false; error: string }
  exportSelectedFlowJson: () => string | null
  openFlowFromTrustedFile: (
    source: FlowFileSource
  ) => Promise<{ ok: true; id: string } | { ok: false; error: string }>
  saveFlowToTrustedFile: (
    id: string,
    source: FlowFileSource,
    options?: { overwrite?: boolean }
  ) => Promise<
    { ok: true; id: string } | { ok: false; error: string; reason?: 'exists' | 'missing' }
  >
  reloadFlowFromFile: (id: string) => Promise<{ ok: true } | { ok: false; error: string }>
  refreshFileStatuses: () => Promise<void>
  addTemplate: (kind: FlowTemplateKind) => Promise<string>

  runSelected: (
    inputs?: Record<string, unknown>,
    options?: { dryRun?: boolean; verbose?: boolean }
  ) => void
  runSelectedOnServer: () => Promise<void>
  pauseRun: () => void
  resumeRun: () => void
  stopRun: () => void
  stepRun: () => void
  setBreakpointsActive: (active: boolean) => void
  setFollowCurrentStep: (active: boolean) => void
  setClearLogsBeforeRun: (active: boolean) => void
  clearLogs: () => void
  /** Collapse expanded verbose log rows (and nested object trees). */
  collapseLogs: () => void
  /** Bump seq so Flows AI chat clears its conversation. */
  clearAiChat: () => void
  clearRun: () => void
  appendLog: (entry: FlowRunLogEntry) => void
  serverRunnerAvailable: boolean | null
  refreshServerRunner: () => Promise<void>
  /** Bumped when logs are cleared so the console can drop REPL output too. */
  logsClearSeq: number
  /** Bumped to remount log rows so expanded verbose trees collapse. */
  logCollapseSeq: number
  /** Bumped when the AI dock tab should clear chat history. */
  aiChatClearSeq: number
  /** Bumped when a file-backed flow is replaced from disk (canvas full remount of nodes). */
  fileReloadSeq: number
}

function loadLocalFlows(): { flows: FlowDocument[]; fileSources: Record<string, FlowFileSource> } {
  const flows: FlowDocument[] = []
  const fileSources: Record<string, FlowFileSource> = {}
  try {
    for (const entry of getSavedFlows()) {
      if (isFlowFileRef(entry)) {
        let source: FlowFileSource
        try {
          source = parseFlowFileRefToken(entry.fileRef)
        } catch {
          continue
        }
        flows.push({
          ...createEmptyFlowDocument({ id: entry.id, name: entry.name }),
          updatedAt: entry.updatedAt,
        })
        fileSources[entry.id] = source
        continue
      }
      const parsed = parseFlowDocument(entry)
      if (parsed.ok) flows.push(parsed.document)
    }
  } catch {
    return { flows: [], fileSources: {} }
  }
  return { flows, fileSources }
}

export const useFlowsStore = create<FlowsState>((set, get) => ({
  flows: [],
  fileSources: {},
  fileStatus: {},
  selectedFlowId: null,
  dirty: false,
  hydrated: false,
  run: null,
  hasRunSession: false,
  breakpointsActive: true,
  followCurrentStep: true,
  clearLogsBeforeRun: false,
  logsClearSeq: 0,
  logCollapseSeq: 0,
  aiChatClearSeq: 0,
  fileReloadSeq: 0,
  _session: null,
  serverRunnerAvailable: null,

  hydrate: async () => {
    if (hydrateInFlight) return hydrateInFlight
    if (get().hydrated) return
    hydrateInFlight = (async () => {
      bindFileWriteFlush()
      const { flows, fileSources } = loadLocalFlows()
      const fileStatus: Record<string, FlowFileStatus> = {}
      for (const id of Object.keys(fileSources)) fileStatus[id] = 'loading'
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
        fileSources,
        fileStatus,
        selectedFlowId,
        dirty: false,
        hydrated: true,
        followCurrentStep: ui.followCurrentStep,
        clearLogsBeforeRun: ui.clearLogsBeforeRun,
      })
      const folders = trustedFolders()
      const resolved = [...flows]
      const nextStatus = { ...fileStatus }
      await Promise.all(
        Object.entries(fileSources).map(async ([id, source]) => {
          try {
            const snap = await withoutTrustedFileIoLog(() => readFlowFileSnapshot(source, folders))
            const idx = resolved.findIndex((flow) => flow.id === id)
            const withId = snap.document.id === id ? snap.document : { ...snap.document, id }
            if (idx >= 0) resolved[idx] = withId
            nextStatus[id] = 'ok'
            const stat = await mtimeForSource(source)
            rememberFileFingerprint(id, {
              hash: snap.hash,
              size: snap.size,
              mtime: stat?.mtime ?? null,
            })
          } catch {
            nextStatus[id] = 'error'
            forgetFileFingerprint(id)
          }
        })
      )
      set({ flows: resolved, fileStatus: nextStatus })
    })()
    try {
      await hydrateInFlight
    } finally {
      hydrateInFlight = null
    }
  },

  persist: () => {
    persistFlows(get().flows, get().fileSources)
    set({ dirty: false })
    void flushPendingFlowFileWrites()
  },

  selectFlow: (id) => {
    if (get().selectedFlowId && get().selectedFlowId !== id) {
      void flushPendingFlowFileWrites()
    }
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
    persistFlows(flows, get().fileSources)
    saveFlowsUi({ selectedFlowId: next.id })
    if (get().fileSources[next.id]) scheduleFileWrite(next.id)
    set({ dirty: false })
  },

  updateSelectedFlow: (updater) => {
    const { flows, selectedFlowId, fileSources, fileStatus } = get()
    if (!selectedFlowId) return
    if (fileSources[selectedFlowId] && fileStatus[selectedFlowId] !== 'ok') return
    const idx = flows.findIndex((f) => f.id === selectedFlowId)
    if (idx < 0) return
    const next = { ...updater(flows[idx]), updatedAt: new Date().toISOString() }
    const copy = [...flows]
    copy[idx] = next
    set({ flows: copy, dirty: true })
    persistFlows(copy, fileSources)
    if (fileSources[selectedFlowId]) scheduleFileWrite(selectedFlowId)
    set({ dirty: false })
  },

  deleteFlow: (id) => {
    cancelFileWrite(id)
    forgetFileFingerprint(id)
    const flows = get().flows.filter((f) => f.id !== id)
    const { [id]: _src, ...fileSources } = get().fileSources
    const { [id]: _st, ...fileStatus } = get().fileStatus
    const selectedFlowId =
      get().selectedFlowId === id ? (flows[0]?.id ?? null) : get().selectedFlowId
    set({ flows, selectedFlowId, fileSources, fileStatus })
    persistFlows(flows, fileSources)
    const ui = getFlowsUi()
    const { [id]: _removed, ...selectedNodeByFlowId } = ui.selectedNodeByFlowId
    const { [id]: _removedWatches, ...watchesByFlowId } = ui.watchesByFlowId
    saveFlowsUi({ selectedFlowId, selectedNodeByFlowId, watchesByFlowId })
  },

  deleteFlowFile: async (id) => {
    const source = get().fileSources[id]
    if (!source) return { ok: false, error: 'Flow is not file-backed' }
    try {
      const abs = absolutePathForFileRef(trustedFolders(), source.alias, source.relativePath)
      await removeTrustedPath(abs, trustedFolders())
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) }
    }
    get().deleteFlow(id)
    return { ok: true }
  },

  clearFlows: () => {
    pendingFileWriteIds.clear()
    fileFingerprints.clear()
    reloadIgnoreUntil.clear()
    reloadInFlight.clear()
    if (fileWriteTimer) {
      clearTimeout(fileWriteTimer)
      fileWriteTimer = null
    }
    set({ flows: [], selectedFlowId: null, fileSources: {}, fileStatus: {} })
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
    persistFlows(flows, get().fileSources)
    if (get().fileSources[id]) scheduleFileWrite(id)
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

  openFlowFromTrustedFile: async (source) => {
    const existing = findFlowIdByFileSource(get().fileSources, source)
    if (existing) {
      get().selectFlow(existing)
      return { ok: true, id: existing }
    }
    try {
      const snap = await readFlowFileSnapshot(source, trustedFolders())
      const taken = get().flows.some((flow) => flow.id === snap.document.id)
      const id = taken
        ? typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `flow-${Date.now()}`
        : snap.document.id
      const next = { ...snap.document, id, updatedAt: new Date().toISOString() }
      const flows = [next, ...get().flows.filter((flow) => flow.id !== id)]
      const fileSources = { ...get().fileSources, [id]: source }
      const fileStatus = { ...get().fileStatus, [id]: 'ok' as const }
      const stat = await mtimeForSource(source)
      rememberFileFingerprint(id, { hash: snap.hash, size: snap.size, mtime: stat?.mtime ?? null })
      set({ flows, fileSources, fileStatus, selectedFlowId: id })
      persistFlows(flows, fileSources)
      saveFlowsUi({ selectedFlowId: id })
      return { ok: true, id }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) }
    }
  },

  saveFlowToTrustedFile: async (id, source, options) => {
    const doc = get().flows.find((flow) => flow.id === id)
    if (!doc) return { ok: false, error: 'Flow not found', reason: 'missing' }
    const current = get().fileSources[id]
    const samePath =
      current && current.alias === source.alias && current.relativePath === source.relativePath
    const otherId = findFlowIdByFileSource(get().fileSources, source)
    if (otherId && otherId !== id) {
      return { ok: false, error: 'Another flow is already linked to this file' }
    }
    try {
      if (!options?.overwrite && !samePath) {
        const exists = await trustedFlowFileExists(source, trustedFolders())
        if (exists) return { ok: false, error: 'File already exists', reason: 'exists' }
      }
      const written = await writeFlowDocumentToTrustedFile(doc, source, trustedFolders())
      const fileSources = { ...get().fileSources, [id]: source }
      const fileStatus = { ...get().fileStatus, [id]: 'ok' as const }
      const stat = await mtimeForSource(source)
      markOwnFileWrite(id, { hash: written.hash, size: written.size, mtime: stat?.mtime ?? null })
      set({ fileSources, fileStatus })
      persistFlows(get().flows, fileSources)
      return { ok: true, id }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) }
    }
  },

  reloadFlowFromFile: async (id) => {
    const source = get().fileSources[id]
    if (!source) return { ok: false, error: 'Flow is not file-backed' }
    cancelFileWrite(id)
    try {
      const snap = await readFlowFileSnapshot(source, trustedFolders())
      const withId = { ...snap.document, id }
      const flows = get().flows.map((flow) => (flow.id === id ? withId : flow))
      const stat = await mtimeForSource(source)
      rememberFileFingerprint(id, { hash: snap.hash, size: snap.size, mtime: stat?.mtime ?? null })
      set({
        flows,
        fileStatus: { ...get().fileStatus, [id]: 'ok' },
        fileReloadSeq: get().fileReloadSeq + 1,
      })
      persistFlows(flows, get().fileSources)
      return { ok: true }
    } catch (err) {
      set({ fileStatus: { ...get().fileStatus, [id]: 'error' } })
      return { ok: false, error: err instanceof Error ? err.message : String(err) }
    }
  },

  refreshFileStatuses: async () => {
    if (!getTrustedFolderFsAPI()?.readFile) return
    const { fileSources } = get()
    const ids = Object.keys(fileSources)
    if (ids.length === 0) return
    const folders = trustedFolders()
    const nextStatus = { ...get().fileStatus }
    const reloaded = new Map<string, FlowDocument>()
    const runningId = get()._session ? get().selectedFlowId : null
    const now = Date.now()

    await Promise.all(
      ids.map(async (id) => {
        const source = fileSources[id]
        if (!source) return
        if (pendingFileWriteIds.has(id)) return
        if (now < (reloadIgnoreUntil.get(id) ?? 0)) return
        if (reloadInFlight.has(id)) return
        try {
          const exists = getTrustedFolderFsAPI()?.statPath
            ? await trustedFlowFileExists(source, folders)
            : true
          if (!exists) {
            nextStatus[id] = 'error'
            return
          }
          const stat = await mtimeForSource(source)
          const prev = fileFingerprints.get(id)
          if (
            prev &&
            stat &&
            prev.mtime != null &&
            stat.mtime === prev.mtime &&
            stat.size === prev.size
          ) {
            nextStatus[id] = 'ok'
            return
          }
          const snap = await withoutTrustedFileIoLog(() => readFlowFileSnapshot(source, folders))
          if (prev?.hash === snap.hash) {
            rememberFileFingerprint(id, {
              hash: snap.hash,
              size: snap.size,
              mtime: stat?.mtime ?? null,
            })
            nextStatus[id] = 'ok'
            return
          }
          if (runningId === id) {
            nextStatus[id] = 'ok'
            return
          }
          reloadInFlight.add(id)
          try {
            cancelFileWrite(id)
            rememberFileFingerprint(id, {
              hash: snap.hash,
              size: snap.size,
              mtime: stat?.mtime ?? null,
            })
            reloaded.set(id, { ...snap.document, id })
            nextStatus[id] = 'ok'
          } finally {
            reloadInFlight.delete(id)
          }
        } catch {
          nextStatus[id] = 'error'
        }
      })
    )
    if (reloaded.size > 0) {
      const nextFlows = get().flows.map((flow) => reloaded.get(flow.id) ?? flow)
      persistFlows(nextFlows, fileSources)
      set({
        flows: nextFlows,
        fileStatus: nextStatus,
        fileReloadSeq: get().fileReloadSeq + 1,
      })
      return
    }
    set({ fileStatus: nextStatus })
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

  runSelected: (inputs, options) => {
    const doc = get().flows.find((f) => f.id === get().selectedFlowId)
    if (!doc) return
    if (getFlowLocalRunBlockReason(doc)) return
    get()._session?.stop()
    const logLimit = clampLogRetentionLimit(
      useSettingsStore.getState().flowLogsLimit,
      DEFAULT_LOG_RETENTION_LIMIT
    )
    const seedLog = get().clearLogsBeforeRun
      ? []
      : retainLastLogEntries(get().run?.log ?? [], logLimit)
    const session = startFlowSession(
      doc,
      {
        onState: (run) => set({ run, hasRunSession: true }),
        onLog: () => {
          /* log is already in run.log via session */
        },
      },
      {
        inputs,
        breakpointsActive: get().breakpointsActive,
        seedLog,
        logLimit,
        dryRun: Boolean(options?.dryRun),
        verbose: Boolean(options?.verbose),
      }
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
    const seedLog = clearBefore ? [] : retainLastLogEntries(get().run?.log ?? [], logLimit)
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
  collapseLogs: () => {
    set({ logCollapseSeq: get().logCollapseSeq + 1 })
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
