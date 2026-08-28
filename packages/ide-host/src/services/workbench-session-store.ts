import { createUri } from '@4d/ide-extension-api'
import type { DocumentManager } from '@4d/ide-project'
import type { EditorTab, WorkbenchStore } from '../workbench/workbench-store'

const SESSION_VERSION = 2 as const
const STORAGE_PREFIX = '4d-ide:project-session:'

export interface PersistedEditorTab {
  path: string
  languageId: string
  label: string
  editorId?: string | null
  isPinned?: boolean
  isDirty?: boolean
}

export interface PersistedDocumentSnapshot {
  content: string
  isDirty: boolean
  version: number
}

export interface ProjectSessionSnapshot {
  version: typeof SESSION_VERSION | 1
  tabs: PersistedEditorTab[]
  activeTabPath: string | null
  activeSidebarView: string | null
  activeSettingsSection: string | null
  activePanel: string | null
  panelVisible: boolean
  editorViewStates: Record<string, unknown>
  /** Unsaved editor buffers keyed by absolute file path. */
  documents?: Record<string, PersistedDocumentSnapshot>
  /** Project-relative folder paths expanded in the explorer. */
  explorerExpandedPaths?: string[]
}

function sessionStorageKey(projectFilePath: string): string {
  return `${STORAGE_PREFIX}${projectFilePath}`
}

export function loadProjectSession(projectFilePath: string): ProjectSessionSnapshot | null {
  try {
    const raw = localStorage.getItem(sessionStorageKey(projectFilePath))
    if (!raw) return null
    const parsed = JSON.parse(raw) as ProjectSessionSnapshot
    if (
      (parsed.version !== 1 && parsed.version !== SESSION_VERSION) ||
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

  const openPaths = new Set(state.tabs.map((tab) => tab.uri.path))
  const editorViewStates = Object.fromEntries(
    Object.entries(state.editorViewStates).filter(([path]) => openPaths.has(path))
  )

  const documents: Record<string, PersistedDocumentSnapshot> = {}
  for (const tab of state.tabs) {
    const doc = documentManager.get(createUri(tab.uri.path))
    if (doc?.isDirty) {
      documents[tab.uri.path] = {
        content: doc.content,
        isDirty: true,
        version: doc.version,
      }
    }
  }

  return {
    version: SESSION_VERSION,
    tabs: state.tabs.map((tab) => ({
      path: tab.uri.path,
      languageId: tab.languageId,
      label: tab.label,
      editorId: tab.editorId ?? null,
      isPinned: tab.isPinned,
      isDirty: tab.isDirty ?? documents[tab.uri.path]?.isDirty ?? false,
    })),
    activeTabPath: state.activeTabUri,
    activeSidebarView: state.activeSidebarView,
    activeSettingsSection: state.activeSettingsSection,
    activePanel: state.activePanel,
    panelVisible: state.panelVisible,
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
  const restoredTabs: EditorTab[] = []

  for (const tab of snapshot.tabs) {
    const exists = await options.bridge.exists(tab.path)
    if (!exists) continue
    const uri = createUri(tab.path)
    await options.documentManager.open(uri, { languageId: tab.languageId })

    const savedDoc = snapshot.documents?.[tab.path]
    if (savedDoc?.isDirty) {
      options.documentManager.applySessionSnapshot(uri, savedDoc)
    }

    restoredTabs.push({
      uri,
      languageId: tab.languageId,
      label: tab.label,
      editorId: tab.editorId ?? null,
      isPinned: tab.isPinned,
      isDirty: savedDoc?.isDirty ?? tab.isDirty ?? false,
    })
  }

  const activeTabPath =
    snapshot.activeTabPath && restoredTabs.some((tab) => tab.uri.path === snapshot.activeTabPath)
      ? snapshot.activeTabPath
      : (restoredTabs.at(-1)?.uri.path ?? null)

  const sidebarViews = options.store.getState().sidebarViews
  const activeSidebarView =
    snapshot.activeSidebarView && sidebarViews.has(snapshot.activeSidebarView)
      ? snapshot.activeSidebarView
      : (sidebarViews.keys().next().value ?? null)

  const settingsSections = options.store.getState().settingsSections
  const activeSettingsSection =
    snapshot.activeSettingsSection && settingsSections.has(snapshot.activeSettingsSection)
      ? snapshot.activeSettingsSection
      : (settingsSections.keys().next().value ?? null)

  const panelViews = options.store.getState().panelViews
  const activePanel =
    snapshot.activePanel && panelViews.has(snapshot.activePanel) ? snapshot.activePanel : null
  const panelVisible = snapshot.panelVisible && activePanel !== null

  options.store.getState().applyRestoredSession({
    tabs: restoredTabs,
    activeTabUri: activeTabPath,
    activeSidebarView,
    activeSettingsSection,
    activePanel,
    panelVisible,
    editorViewStates: snapshot.editorViewStates,
    explorerExpandedPaths: snapshot.explorerExpandedPaths ?? [],
  })
}

let persistTimer: ReturnType<typeof setTimeout> | null = null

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
  const unsubscribe = store.subscribe(() => {
    if (store.getState().project) scheduleProjectSessionPersist(store, documentManager)
  })

  const unsubscribeDocuments = store.getState().subscribeDocumentChange(() => {
    if (store.getState().project) scheduleProjectSessionPersist(store, documentManager)
  })

  const flush = () => persistCurrentProjectSession(store, documentManager)
  window.addEventListener('beforeunload', flush)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush()
  })

  return () => {
    unsubscribe()
    unsubscribeDocuments.dispose()
    window.removeEventListener('beforeunload', flush)
    if (persistTimer) clearTimeout(persistTimer)
    flush()
  }
}

export type { Uri } from '@4d/ide-extension-api'
