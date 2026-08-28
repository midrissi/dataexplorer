import { createUri, type Uri } from '@4d/ide-extension-api'
import type { DocumentManager } from '@4d/ide-project'
import type { EditorTab, WorkbenchStore } from '../workbench/workbench-store'
import type { NativeBridge } from './native-bridge'

const SESSION_VERSION = 1 as const
const STORAGE_PREFIX = '4d-ide:project-session:'

export interface PersistedEditorTab {
  path: string
  languageId: string
  label: string
  isPinned?: boolean
}

export interface ProjectSessionSnapshot {
  version: typeof SESSION_VERSION
  tabs: PersistedEditorTab[]
  activeTabPath: string | null
  activeSidebarView: string | null
  activeSettingsSection: string | null
  activePanel: string | null
  panelVisible: boolean
  editorViewStates: Record<string, unknown>
}

function sessionStorageKey(projectFilePath: string): string {
  return `${STORAGE_PREFIX}${projectFilePath}`
}

export function loadProjectSession(projectFilePath: string): ProjectSessionSnapshot | null {
  try {
    const raw = localStorage.getItem(sessionStorageKey(projectFilePath))
    if (!raw) return null
    const parsed = JSON.parse(raw) as ProjectSessionSnapshot
    if (parsed.version !== SESSION_VERSION || !Array.isArray(parsed.tabs)) return null
    return parsed
  } catch {
    return null
  }
}

export function saveProjectSession(projectFilePath: string, snapshot: ProjectSessionSnapshot): void {
  try {
    localStorage.setItem(sessionStorageKey(projectFilePath), JSON.stringify(snapshot))
  } catch {
    /* private browsing / quota */
  }
}

export function captureProjectSession(store: WorkbenchStore): ProjectSessionSnapshot | null {
  const state = store.getState()
  if (!state.project) return null

  const openPaths = new Set(state.tabs.map((tab) => tab.uri.path))
  const editorViewStates = Object.fromEntries(
    Object.entries(state.editorViewStates).filter(([path]) => openPaths.has(path)),
  )

  return {
    version: SESSION_VERSION,
    tabs: state.tabs.map((tab) => ({
      path: tab.uri.path,
      languageId: tab.languageId,
      label: tab.label,
      isPinned: tab.isPinned,
    })),
    activeTabPath: state.activeTabUri,
    activeSidebarView: state.activeSidebarView,
    activeSettingsSection: state.activeSettingsSection,
    activePanel: state.activePanel,
    panelVisible: state.panelVisible,
    editorViewStates,
  }
}

export function persistCurrentProjectSession(store: WorkbenchStore): void {
  const snapshot = captureProjectSession(store)
  const project = store.getState().project
  if (!snapshot || !project) return
  saveProjectSession(project.projectFilePath, snapshot)
}

export async function restoreProjectSession(
  snapshot: ProjectSessionSnapshot,
  options: {
    store: WorkbenchStore
    documentManager: DocumentManager
    bridge: NativeBridge
  },
): Promise<void> {
  const restoredTabs: EditorTab[] = []

  for (const tab of snapshot.tabs) {
    const exists = await options.bridge.exists(tab.path)
    if (!exists) continue
    const uri = createUri(tab.path)
    await options.documentManager.open(uri)
    restoredTabs.push({
      uri,
      languageId: tab.languageId,
      label: tab.label,
      isPinned: tab.isPinned,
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
  })
}

let persistTimer: ReturnType<typeof setTimeout> | null = null

export function scheduleProjectSessionPersist(store: WorkbenchStore): void {
  if (persistTimer) clearTimeout(persistTimer)
  persistTimer = setTimeout(() => {
    persistTimer = null
    persistCurrentProjectSession(store)
  }, 300)
}

export function startProjectSessionPersistence(store: WorkbenchStore): () => void {
  const unsubscribe = store.subscribe(() => {
    if (store.getState().project) scheduleProjectSessionPersist(store)
  })

  const flush = () => persistCurrentProjectSession(store)
  window.addEventListener('beforeunload', flush)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush()
  })

  return () => {
    unsubscribe()
    window.removeEventListener('beforeunload', flush)
    if (persistTimer) clearTimeout(persistTimer)
    flush()
  }
}

export type { Uri }
