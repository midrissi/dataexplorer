import { createUri } from '@4d/ide-extension-api'
import type { DocumentManager } from '@4d/ide-project'
import {
  collectUniqueTabs,
  createEditorGroup,
  type EditorGroup,
  type EditorLayoutNode,
} from '../lib/editor-groups'
import { EXTENSIONS_EDITOR_ID, EXTENSIONS_TAB_PATH } from '../workbench/extensions-tab'
import { SETTINGS_EDITOR_ID, SETTINGS_TAB_PATH } from '../workbench/settings-tab'
import type { EditorTab, WorkbenchStore } from '../workbench/workbench-store'

const SESSION_VERSION = 5 as const
const STORAGE_PREFIX = '4d-ide:project-session:'
const BUILTIN_OUTPUT_PANEL_ID = 'workbench.output'
const BUILTIN_TERMINAL_PANEL_ID = 'workbench.terminal'

export interface PersistedEditorTab {
  path: string
  languageId: string
  label: string
  editorId?: string | null
  isPinned?: boolean
  isPreview?: boolean
  isDirty?: boolean
}

export interface PersistedEditorGroup {
  id: string
  tabs: PersistedEditorTab[]
  activeTabPath: string | null
}

export interface PersistedDocumentSnapshot {
  content: string
  isDirty: boolean
  version: number
  /** Buffer was opened with explicit content (git diffs, etc.). */
  virtual?: boolean
}

export interface ProjectSessionSnapshot {
  version: typeof SESSION_VERSION | 1 | 2 | 3 | 4
  tabs: PersistedEditorTab[]
  activeTabPath: string | null
  editorGroups?: PersistedEditorGroup[]
  activeGroupId?: string
  editorGroupSizes?: number[]
  /** Nested split tree; when missing, restore falls back to a flat horizontal split. */
  editorLayout?: EditorLayoutNode
  activeSidebarView: string | null
  activeSettingsSection: string | null
  activePanel: string | null
  panelVisible: boolean
  /** Per-panel UI state (sub-tabs, filters, …). */
  panelViewState?: Record<string, Record<string, unknown>>
  editorViewStates: Record<string, unknown>
  /** Unsaved editor buffers keyed by absolute file path. */
  documents?: Record<string, PersistedDocumentSnapshot>
  /** Project-relative folder paths expanded in the explorer. */
  explorerExpandedPaths?: string[]
}

function sessionStorageKey(projectFilePath: string): string {
  return `${STORAGE_PREFIX}${projectFilePath}`
}

function toPersistedTab(tab: EditorTab): PersistedEditorTab {
  return {
    path: tab.uri.path,
    languageId: tab.languageId,
    label: tab.label,
    editorId: tab.editorId ?? null,
    isPinned: tab.isPinned,
    isPreview: tab.isPreview,
    isDirty: tab.isDirty,
  }
}

export function loadProjectSession(projectFilePath: string): ProjectSessionSnapshot | null {
  try {
    const raw = localStorage.getItem(sessionStorageKey(projectFilePath))
    if (!raw) return null
    const parsed = JSON.parse(raw) as ProjectSessionSnapshot
    if (
      (parsed.version !== 1 &&
        parsed.version !== 2 &&
        parsed.version !== 3 &&
        parsed.version !== 4 &&
        parsed.version !== SESSION_VERSION) ||
      !Array.isArray(parsed.tabs)
    ) {
      return null
    }
    return parsed
  } catch {
    return null
  }
}

export function saveProjectSession(
  projectFilePath: string,
  snapshot: ProjectSessionSnapshot
): void {
  try {
    localStorage.setItem(
      sessionStorageKey(projectFilePath),
      JSON.stringify({ ...snapshot, version: SESSION_VERSION })
    )
  } catch {
    /* private browsing / quota */
  }
}

export function captureProjectSession(
  store: WorkbenchStore,
  documentManager: DocumentManager
): ProjectSessionSnapshot | null {
  const state = store.getState()
  if (!state.project) return null

  const uniqueTabs =
    state.editorGroups && state.editorGroups.length > 0
      ? collectUniqueTabs(state.editorGroups)
      : state.tabs
  const openPaths = new Set(uniqueTabs.map((tab) => tab.uri.path))
  const editorViewStates = Object.fromEntries(
    Object.entries(state.editorViewStates).filter(([key]) => {
      const path = key.includes('::') ? key.slice(key.indexOf('::') + 2) : key
      return openPaths.has(path)
    })
  )

  const documents: Record<string, PersistedDocumentSnapshot> = {}
  for (const tab of uniqueTabs) {
    const doc = documentManager.get(createUri(tab.uri.path))
    if (!doc) continue
    // Dirty file buffers + virtual editors (git diffs) must survive reload.
    if (!doc.isDirty && !doc.virtual) continue
    documents[tab.uri.path] = {
      content: doc.content,
      isDirty: doc.isDirty,
      version: doc.version,
      virtual: doc.virtual || undefined,
    }
  }

  return {
    version: SESSION_VERSION,
    tabs: uniqueTabs.map(toPersistedTab),
    activeTabPath: state.activeTabUri,
    editorGroups: (state.editorGroups ?? []).map((group) => ({
      id: group.id,
      tabs: group.tabs.map(toPersistedTab),
      activeTabPath: group.activeTabUri,
    })),
    activeGroupId: state.activeGroupId,
    editorGroupSizes: state.editorGroupSizes,
    editorLayout: state.editorLayout,
    activeSidebarView: state.activeSidebarView,
    activeSettingsSection: state.activeSettingsSection,
    activePanel: state.activePanel,
    panelVisible: state.panelVisible,
    panelViewState: state.panelViewState,
    editorViewStates,
    documents,
    explorerExpandedPaths: [...state.explorerExpandedPaths],
  }
}

export function persistCurrentProjectSession(
  store: WorkbenchStore,
  documentManager: DocumentManager
): void {
  const snapshot = captureProjectSession(store, documentManager)
  const project = store.getState().project
  if (!snapshot || !project) return
  saveProjectSession(project.projectFilePath, snapshot)
}

export async function restoreProjectSession(
  snapshot: ProjectSessionSnapshot,
  options: {
    store: WorkbenchStore
    documentManager: DocumentManager
    bridge: { exists(path: string): Promise<boolean> }
  }
): Promise<void> {
  const tabByPath = new Map<string, EditorTab>()

  async function materializeTab(tab: PersistedEditorTab): Promise<EditorTab | null> {
    const cached = tabByPath.get(tab.path)
    if (cached) return cached

    const savedDoc = snapshot.documents?.[tab.path]
    const isVirtualWorkbenchTab =
      tab.path === SETTINGS_TAB_PATH ||
      tab.path === EXTENSIONS_TAB_PATH ||
      tab.editorId === SETTINGS_EDITOR_ID ||
      tab.editorId === EXTENSIONS_EDITOR_ID
    const isVirtual = savedDoc?.virtual === true || isVirtualWorkbenchTab
    if (!isVirtual) {
      const exists = await options.bridge.exists(tab.path)
      if (!exists && !savedDoc?.isDirty) return null
    }

    const uri = createUri(tab.path)
    if (savedDoc) {
      await options.documentManager.open(uri, {
        languageId: tab.languageId,
        content: savedDoc.content,
      })
      options.documentManager.applySessionSnapshot(uri, {
        content: savedDoc.content,
        isDirty: savedDoc.isDirty,
        version: savedDoc.version,
        ...(savedDoc.virtual || isVirtual ? { virtual: true as const } : {}),
      })
    } else if (isVirtualWorkbenchTab) {
      await options.documentManager.open(uri, {
        languageId: tab.languageId,
        content: '',
      })
    } else {
      await options.documentManager.open(uri, { languageId: tab.languageId })
    }

    const restored: EditorTab = {
      uri,
      languageId: tab.languageId,
      label: tab.label,
      editorId: tab.editorId ?? null,
      isPinned: tab.isPinned,
      isPreview: tab.isPreview,
      isDirty: savedDoc?.isDirty ?? tab.isDirty ?? false,
    }
    tabByPath.set(tab.path, restored)
    return restored
  }

  for (const tab of snapshot.tabs) {
    await materializeTab(tab)
  }

  let restoredGroups: EditorGroup[] | undefined
  if (snapshot.editorGroups?.length) {
    restoredGroups = []
    for (const group of snapshot.editorGroups) {
      const tabs: EditorTab[] = []
      for (const tab of group.tabs) {
        const restored = await materializeTab(tab)
        if (restored) tabs.push(restored)
      }
      if (tabs.length === 0 && snapshot.editorGroups.length > 1) continue
      restoredGroups.push(
        createEditorGroup({
          id: group.id,
          tabs,
          activeTabUri:
            group.activeTabPath && tabs.some((tab) => tab.uri.path === group.activeTabPath)
              ? group.activeTabPath
              : (tabs[0]?.uri.path ?? null),
        })
      )
    }
    if (restoredGroups.length === 0) restoredGroups = undefined
  }

  const restoredTabs = [...tabByPath.values()]
  const activeTabPath =
    snapshot.activeTabPath && restoredTabs.some((tab) => tab.uri.path === snapshot.activeTabPath)
      ? snapshot.activeTabPath
      : (restoredTabs.at(-1)?.uri.path ?? null)

  const state = options.store.getState()
  const contributedSidebarIds = new Set(
    state.manifests.flatMap(
      (manifest) => manifest.contributes.views?.sidebar?.map((v) => v.id) ?? []
    )
  )
  const contributedSettingsIds = new Set(
    state.manifests.flatMap((manifest) => manifest.contributes.settings?.map((s) => s.id) ?? [])
  )

  // Prefer contributed view ids: settings/extensions are workbench-hosted and never
  // appear in `sidebarViews` (only explorer-style providers register React views).
  let activeSidebarView =
    snapshot.activeSidebarView &&
    (state.sidebarViews.has(snapshot.activeSidebarView) ||
      contributedSidebarIds.has(snapshot.activeSidebarView))
      ? snapshot.activeSidebarView
      : (contributedSidebarIds.values().next().value ??
        state.sidebarViews.keys().next().value ??
        null)
  // Settings / Extensions used to be full-page sidebar views; they are now editor tabs.
  if (activeSidebarView === '4d.preferences' || activeSidebarView === '4d.extensions') {
    activeSidebarView =
      [...contributedSidebarIds].find((id) => id !== '4d.preferences' && id !== '4d.extensions') ??
      state.sidebarViews.keys().next().value ??
      '4d.explorer'
  }

  const activeSettingsSection =
    snapshot.activeSettingsSection &&
    (state.settingsSections.has(snapshot.activeSettingsSection) ||
      contributedSettingsIds.has(snapshot.activeSettingsSection))
      ? snapshot.activeSettingsSection
      : (contributedSettingsIds.values().next().value ??
        state.settingsSections.keys().next().value ??
        null)

  const contributedPanelIds = new Set(
    state.manifests.flatMap((manifest) => manifest.contributes.views?.panel?.map((v) => v.id) ?? [])
  )
  const isKnownPanel = (id: string) =>
    id === BUILTIN_OUTPUT_PANEL_ID ||
    id === BUILTIN_TERMINAL_PANEL_ID ||
    state.panelViews.has(id) ||
    contributedPanelIds.has(id) ||
    state.panelViewTitles.has(id)

  // Keep the last selected panel tab even when the panel is closed so toggle/reopen
  // and refresh restore the same tab. `workbench.output` is built-in (not in panelViews).
  const activePanel =
    snapshot.activePanel && isKnownPanel(snapshot.activePanel) ? snapshot.activePanel : null
  const panelVisible = Boolean(snapshot.panelVisible && activePanel !== null)

  const panelViewState =
    snapshot.panelViewState && typeof snapshot.panelViewState === 'object'
      ? Object.fromEntries(
          Object.entries(snapshot.panelViewState).filter(
            (entry): entry is [string, Record<string, unknown>] =>
              typeof entry[0] === 'string' &&
              entry[1] != null &&
              typeof entry[1] === 'object' &&
              !Array.isArray(entry[1])
          )
        )
      : {}

  options.store.getState().applyRestoredSession({
    tabs: restoredTabs,
    activeTabUri: activeTabPath,
    editorGroups: restoredGroups,
    activeGroupId: snapshot.activeGroupId,
    editorGroupSizes: snapshot.editorGroupSizes,
    editorLayout: snapshot.editorLayout,
    activeSidebarView,
    activeSettingsSection,
    activePanel,
    panelVisible,
    panelViewState,
    editorViewStates: snapshot.editorViewStates,
    explorerExpandedPaths: snapshot.explorerExpandedPaths ?? [],
  })
}

let persistTimer: ReturnType<typeof setTimeout> | null = null
let flushPendingSession: (() => void) | null = null

/** Flush any debounced session write (e.g. before IDE reload). */
export function flushPendingProjectSession(): void {
  flushPendingSession?.()
}

export function flushProjectSessionPersist(
  store: WorkbenchStore,
  documentManager: DocumentManager
): void {
  if (persistTimer) {
    clearTimeout(persistTimer)
    persistTimer = null
  }
  persistCurrentProjectSession(store, documentManager)
}

export function scheduleProjectSessionPersist(
  store: WorkbenchStore,
  documentManager: DocumentManager
): void {
  if (persistTimer) clearTimeout(persistTimer)
  persistTimer = setTimeout(() => {
    persistTimer = null
    persistCurrentProjectSession(store, documentManager)
  }, 300)
}

export function startProjectSessionPersistence(
  store: WorkbenchStore,
  documentManager: DocumentManager
): () => void {
  flushPendingSession = () => flushProjectSessionPersist(store, documentManager)

  const unsubscribe = store.subscribe(() => {
    if (store.getState().project) scheduleProjectSessionPersist(store, documentManager)
  })

  const unsubscribeDocuments = store.getState().subscribeDocumentChange(() => {
    if (store.getState().project) scheduleProjectSessionPersist(store, documentManager)
  })

  const flush = () => flushProjectSessionPersist(store, documentManager)
  window.addEventListener('beforeunload', flush)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush()
  })

  return () => {
    flushPendingSession = null
    unsubscribe()
    unsubscribeDocuments.dispose()
    window.removeEventListener('beforeunload', flush)
    flush()
  }
}

export type { Uri } from '@4d/ide-extension-api'
