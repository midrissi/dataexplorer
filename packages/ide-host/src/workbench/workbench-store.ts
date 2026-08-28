import type {
  DocumentChangeEvent,
  EditorDocument,
  EditorPaneProps,
  ExtensionManifest,
  OpenDocumentOptions,
  ProjectInfo,
  SettingsSectionProps,
  Uri,
  ViewPaneProps,
} from '@4d/ide-extension-api'
import type { ComponentType } from 'react'
import { create } from 'zustand'
import { matchGlob } from '../lib/match-glob'
import {
  DEFAULT_WORKBENCH_LAYOUT,
  loadWorkbenchLayout,
  saveWorkbenchLayout,
  WORKBENCH_LAYOUT_LIMITS,
} from '../lib/workbench-layout-storage'
import {
  insertTabAfterPinned,
  moveTabInList,
  pinTabAtIndex,
  resolveActiveTabAfterBulkClose,
  resolveActiveTabAfterClose,
  unpinTabAtIndex,
  updateTabActivationOrder,
} from '../lib/workbench-tabs'

export interface EditorTab {
  uri: Uri
  languageId: string
  label: string
  isPinned?: boolean
  isDirty?: boolean
}

export interface WorkbenchState {
  project: ProjectInfo | null
  tabs: EditorTab[]
  activeTabUri: string | null
  /** Most-recently-used tab paths (active tab first). */
  tabActivationOrder: string[]
  manifests: ExtensionManifest[]
  editors: Map<string, ComponentType<EditorPaneProps>>
  sidebarViews: Map<string, ComponentType<ViewPaneProps>>
  panelViews: Map<string, ComponentType<ViewPaneProps>>
  panelViewTitles: Map<string, string>
  activeSidebarView: string | null
  activePanel: string | null
  panelVisible: boolean
  sidebarWidth: number
  panelHeight: number
  settingsNavWidth: number
  settingsSections: Map<string, ComponentType<SettingsSectionProps>>
  activeSettingsSection: string | null
  editorViewStates: Record<string, unknown>
  statusItems: Map<string, string>
  toast: { type: 'info' | 'error'; message: string } | null
  commandHandlers: Map<string, (...args: unknown[]) => unknown>
  documentListeners: Set<(event: DocumentChangeEvent) => void>
  projectOpenListeners: Set<(project: ProjectInfo) => void>
  projectCloseListeners: Set<() => void>
}

export interface WorkbenchActions {
  registerExtensions: (manifests: ExtensionManifest[]) => void
  registerEditor: (id: string, component: ComponentType<EditorPaneProps>) => void
  unregisterEditor: (id: string) => void
  registerView: (location: 'sidebar' | 'panel', id: string, component: ComponentType<ViewPaneProps>) => void
  unregisterView: (location: 'sidebar' | 'panel', id: string) => void
  setProject: (project: ProjectInfo | null, options?: { clearTabs?: boolean }) => void
  applyRestoredSession: (session: {
    tabs: EditorTab[]
    activeTabUri: string | null
    activeSidebarView: string | null
    activeSettingsSection: string | null
    activePanel: string | null
    panelVisible: boolean
    editorViewStates: Record<string, unknown>
  }) => void
  setEditorViewState: (path: string, state: unknown) => void
  openTab: (uri: Uri, languageId: string, options?: OpenDocumentOptions) => void
  closeTab: (uri: Uri) => void
  closeOtherTabs: (uri: Uri) => void
  closeTabsToLeft: (uri: Uri) => void
  closeAllTabs: () => void
  closeTabsToRight: (uri: Uri) => void
  pinTab: (uri: Uri) => void
  unpinTab: (uri: Uri) => void
  togglePinTab: (uri: Uri) => void
  pinAllTabs: () => void
  unpinAllTabs: () => void
  moveTab: (fromIndex: number, toIndex: number) => void
  setActiveTab: (uri: Uri) => void
  setActiveSidebarView: (id: string) => void
  setActivePanel: (id: string | null) => void
  togglePanel: () => void
  setPanelVisible: (visible: boolean) => void
  adjustSidebarWidth: (delta: number) => void
  adjustPanelHeight: (delta: number) => void
  adjustSettingsNavWidth: (delta: number) => void
  resetSidebarWidth: () => void
  resetPanelHeight: () => void
  resetSettingsNavWidth: () => void
  registerSettingsSection: (id: string, component: ComponentType<SettingsSectionProps>) => void
  unregisterSettingsSection: (id: string) => void
  setActiveSettingsSection: (id: string | null) => void
  setStatusItem: (id: string, text: string) => void
  removeStatusItem: (id: string) => void
  setToast: (toast: WorkbenchState['toast']) => void
  registerCommand: (id: string, handler: (...args: unknown[]) => unknown) => void
  unregisterCommand: (id: string) => void
  executeCommand: (id: string, ...args: unknown[]) => Promise<unknown>
  onDocumentChange: (event: DocumentChangeEvent) => void
  subscribeDocumentChange: (listener: (event: DocumentChangeEvent) => void) => { dispose: () => void }
  subscribeProjectOpen: (listener: (project: ProjectInfo) => void) => { dispose: () => void }
  subscribeProjectClose: (listener: () => void) => { dispose: () => void }
}

export type WorkbenchStore = typeof useWorkbenchStore

function fileName(path: string): string {
  return path.split('/').pop() ?? path
}

const initialLayout = typeof window !== 'undefined' ? loadWorkbenchLayout() : DEFAULT_WORKBENCH_LAYOUT

function persistLayout(state: Pick<WorkbenchState, 'sidebarWidth' | 'panelHeight' | 'settingsNavWidth'>) {
  saveWorkbenchLayout({
    sidebarWidth: state.sidebarWidth,
    panelHeight: state.panelHeight,
    settingsNavWidth: state.settingsNavWidth,
  })
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export const useWorkbenchStore = create<WorkbenchState & WorkbenchActions>((set, get) => ({
  project: null,
  tabs: [],
  activeTabUri: null,
  tabActivationOrder: [],
  manifests: [],
  editors: new Map(),
  sidebarViews: new Map(),
  panelViews: new Map(),
  panelViewTitles: new Map(),
  activeSidebarView: null,
  activePanel: null,
  panelVisible: false,
  sidebarWidth: initialLayout.sidebarWidth,
  panelHeight: initialLayout.panelHeight,
  settingsNavWidth: initialLayout.settingsNavWidth,
  settingsSections: new Map(),
  activeSettingsSection: null,
  editorViewStates: {},
  statusItems: new Map(),
  toast: null,
  commandHandlers: new Map(),
  documentListeners: new Set(),
  projectOpenListeners: new Set(),
  projectCloseListeners: new Set(),

  registerExtensions: (manifests) => {
    const sidebar = manifests.flatMap((m) => m.contributes.views?.sidebar?.map((v) => v.id) ?? [])
    const settingsSections = manifests.flatMap((m) => m.contributes.settings ?? [])
    const panelViewTitles = new Map(get().panelViewTitles)
    for (const manifest of manifests) {
      for (const view of manifest.contributes.views?.panel ?? []) {
        panelViewTitles.set(view.id, view.title)
      }
    }
    set({
      manifests,
      panelViewTitles,
      activeSidebarView: sidebar[0] ?? null,
      activeSettingsSection: settingsSections[0]?.id ?? null,
    })
  },

  registerEditor: (id, component) => {
    const editors = new Map(get().editors)
    editors.set(id, component)
    set({ editors })
  },

  unregisterEditor: (id) => {
    const editors = new Map(get().editors)
    editors.delete(id)
    set({ editors })
  },

  registerView: (location, id, component) => {
    if (location === 'sidebar') {
      const sidebarViews = new Map(get().sidebarViews)
      sidebarViews.set(id, component)
      set({ sidebarViews, activeSidebarView: get().activeSidebarView ?? id })
    } else {
      const panelViews = new Map(get().panelViews)
      panelViews.set(id, component)
      set({ panelViews })
    }
  },

  unregisterView: (location, id) => {
    if (location === 'sidebar') {
      const sidebarViews = new Map(get().sidebarViews)
      sidebarViews.delete(id)
      set({ sidebarViews })
    } else {
      const panelViews = new Map(get().panelViews)
      panelViews.delete(id)
      set({ panelViews })
    }
  },

  setProject: (project, options) => {
    const clearTabs = options?.clearTabs !== false
    set({
      project,
      ...(clearTabs
        ? { tabs: [], activeTabUri: null, tabActivationOrder: [], editorViewStates: {} }
        : {}),
    })
    if (project) {
      for (const listener of get().projectOpenListeners) listener(project)
    } else {
      for (const listener of get().projectCloseListeners) listener()
    }
  },

  applyRestoredSession: (session) => {
    const tabActivationOrder =
      session.activeTabUri !== null
        ? updateTabActivationOrder(
            session.tabs.map((tab) => tab.uri.path),
            session.activeTabUri,
          )
        : session.tabs.map((tab) => tab.uri.path)
    set({
      tabs: session.tabs,
      activeTabUri: session.activeTabUri,
      tabActivationOrder,
      activeSidebarView: session.activeSidebarView,
      activeSettingsSection: session.activeSettingsSection,
      activePanel: session.activePanel,
      panelVisible: session.panelVisible,
      editorViewStates: session.editorViewStates,
    })
  },

  setEditorViewState: (path, state) => {
    set({ editorViewStates: { ...get().editorViewStates, [path]: state } })
  },

  openTab: (uri, languageId) => {
    const { tabs: currentTabs, tabActivationOrder } = get()
    const existing = currentTabs.find((tab) => tab.uri.path === uri.path)
    const tabs = existing
      ? currentTabs
      : insertTabAfterPinned(currentTabs, {
          uri,
          languageId,
          label: fileName(uri.path),
          isPinned: false,
        })
    set({
      tabs,
      activeTabUri: uri.path,
      tabActivationOrder: updateTabActivationOrder(tabActivationOrder, uri.path),
    })
  },

  closeTab: (uri) => {
    const { tabs, activeTabUri, tabActivationOrder } = get()
    const tabIndex = tabs.findIndex((tab) => tab.uri.path === uri.path)
    const tab = tabs[tabIndex]
    if (!tab || tab.isPinned) return

    const remainingTabs = tabs.filter((item) => item.uri.path !== uri.path)
    set({
      tabs: remainingTabs,
      activeTabUri: resolveActiveTabAfterClose({
        activeTabUri,
        closedPath: uri.path,
        closedIndex: tabIndex,
        remainingTabs,
        tabActivationOrder,
      }),
      tabActivationOrder: tabActivationOrder.filter((path) => path !== uri.path),
    })
  },

  closeOtherTabs: (uri) => {
    const { tabs, activeTabUri } = get()
    const remainingTabs = tabs.filter((tab) => tab.uri.path === uri.path || tab.isPinned)
    set({
      tabs: remainingTabs,
      activeTabUri: resolveActiveTabAfterBulkClose({
        activeTabUri,
        remainingTabs,
        fallbackPath: uri.path,
      }),
    })
  },

  closeTabsToLeft: (uri) => {
    const { tabs, activeTabUri } = get()
    const tabIndex = tabs.findIndex((tab) => tab.uri.path === uri.path)
    if (tabIndex < 0) return
    const remainingTabs = tabs.filter((tab, index) => index >= tabIndex || tab.isPinned)
    set({
      tabs: remainingTabs,
      activeTabUri: resolveActiveTabAfterBulkClose({ activeTabUri, remainingTabs }),
    })
  },

  closeAllTabs: () => {
    const { tabs, activeTabUri } = get()
    const remainingTabs = tabs.filter((tab) => tab.isPinned)
    set({
      tabs: remainingTabs,
      activeTabUri: resolveActiveTabAfterBulkClose({ activeTabUri, remainingTabs }),
    })
  },

  closeTabsToRight: (uri) => {
    const { tabs, activeTabUri } = get()
    const tabIndex = tabs.findIndex((tab) => tab.uri.path === uri.path)
    if (tabIndex < 0) return
    const remainingTabs = tabs.filter((tab, index) => index <= tabIndex || tab.isPinned)
    set({
      tabs: remainingTabs,
      activeTabUri: resolveActiveTabAfterBulkClose({
        activeTabUri,
        remainingTabs,
        fallbackPath: uri.path,
      }),
    })
  },

  pinTab: (uri) => {
    const tabIndex = get().tabs.findIndex((tab) => tab.uri.path === uri.path)
    if (tabIndex < 0) return
    set({ tabs: pinTabAtIndex(get().tabs, tabIndex) })
  },

  unpinTab: (uri) => {
    const tabIndex = get().tabs.findIndex((tab) => tab.uri.path === uri.path)
    if (tabIndex < 0) return
    set({ tabs: unpinTabAtIndex(get().tabs, tabIndex) })
  },

  togglePinTab: (uri) => {
    const tab = get().tabs.find((item) => item.uri.path === uri.path)
    if (!tab) return
    if (tab.isPinned) get().unpinTab(uri)
    else get().pinTab(uri)
  },

  pinAllTabs: () => {
    set({
      tabs: get().tabs.map((tab) => ({ ...tab, isPinned: true })),
    })
  },

  unpinAllTabs: () => {
    set({
      tabs: get().tabs.map((tab) => ({ ...tab, isPinned: false })),
    })
  },

  moveTab: (fromIndex, toIndex) => {
    const nextTabs = moveTabInList(get().tabs, fromIndex, toIndex)
    if (nextTabs) set({ tabs: nextTabs })
  },

  setActiveTab: (uri) => {
    set({
      activeTabUri: uri.path,
      tabActivationOrder: updateTabActivationOrder(get().tabActivationOrder, uri.path),
    })
  },

  setActiveSidebarView: (id) => {
    if (id === '4d.preferences') {
      const sections = get().manifests.flatMap((m) => m.contributes.settings ?? [])
      set({
        activeSidebarView: id,
        activeSettingsSection: get().activeSettingsSection ?? sections[0]?.id ?? null,
      })
      return
    }
    set({ activeSidebarView: id })
  },

  setActivePanel: (id) => set({ activePanel: id, panelVisible: id !== null }),

  togglePanel: () => {
    const { panelVisible, activePanel } = get()
    if (panelVisible) {
      set({ panelVisible: false })
      return
    }
    const nextPanel = activePanel ?? 'workbench.output'
    set({ activePanel: nextPanel, panelVisible: nextPanel !== null })
  },

  setPanelVisible: (visible) => set({ panelVisible: visible }),

  adjustSidebarWidth: (delta) => {
    const { min, max } = WORKBENCH_LAYOUT_LIMITS.sidebarWidth
    const sidebarWidth = clamp(get().sidebarWidth + delta, min, max)
    set({ sidebarWidth })
    persistLayout({ ...get(), sidebarWidth })
  },

  adjustPanelHeight: (delta) => {
    const { min, max } = WORKBENCH_LAYOUT_LIMITS.panelHeight
    const panelHeight = clamp(get().panelHeight - delta, min, max)
    set({ panelHeight })
    persistLayout({ ...get(), panelHeight })
  },

  adjustSettingsNavWidth: (delta) => {
    const { min, max } = WORKBENCH_LAYOUT_LIMITS.settingsNavWidth
    const settingsNavWidth = clamp(get().settingsNavWidth + delta, min, max)
    set({ settingsNavWidth })
    persistLayout({ ...get(), settingsNavWidth })
  },

  resetSidebarWidth: () => {
    const sidebarWidth = DEFAULT_WORKBENCH_LAYOUT.sidebarWidth
    set({ sidebarWidth })
    persistLayout({ ...get(), sidebarWidth })
  },

  resetPanelHeight: () => {
    const panelHeight = DEFAULT_WORKBENCH_LAYOUT.panelHeight
    set({ panelHeight })
    persistLayout({ ...get(), panelHeight })
  },

  resetSettingsNavWidth: () => {
    const settingsNavWidth = DEFAULT_WORKBENCH_LAYOUT.settingsNavWidth
    set({ settingsNavWidth })
    persistLayout({ ...get(), settingsNavWidth })
  },

  registerSettingsSection: (id, component) => {
    const settingsSections = new Map(get().settingsSections)
    settingsSections.set(id, component)
    set({ settingsSections })
  },

  unregisterSettingsSection: (id) => {
    const settingsSections = new Map(get().settingsSections)
    settingsSections.delete(id)
    set({ settingsSections })
  },

  setActiveSettingsSection: (id) => set({ activeSettingsSection: id }),

  setStatusItem: (id, text) => {
    const statusItems = new Map(get().statusItems)
    statusItems.set(id, text)
    set({ statusItems })
  },

  removeStatusItem: (id) => {
    const statusItems = new Map(get().statusItems)
    statusItems.delete(id)
    set({ statusItems })
  },

  setToast: (toast) => set({ toast }),

  registerCommand: (id, handler) => {
    const commandHandlers = new Map(get().commandHandlers)
    commandHandlers.set(id, handler)
    set({ commandHandlers })
  },

  unregisterCommand: (id) => {
    const commandHandlers = new Map(get().commandHandlers)
    commandHandlers.delete(id)
    set({ commandHandlers })
  },

  executeCommand: async (id, ...args) => {
    const handler = get().commandHandlers.get(id)
    if (!handler) throw new Error(`Unknown command: ${id}`)
    return handler(...args)
  },

  onDocumentChange: (event) => {
    for (const listener of get().documentListeners) listener(event)
  },

  subscribeDocumentChange: (listener) => {
    get().documentListeners.add(listener)
    return { dispose: () => get().documentListeners.delete(listener) }
  },

  subscribeProjectOpen: (listener) => {
    get().projectOpenListeners.add(listener)
    return { dispose: () => get().projectOpenListeners.delete(listener) }
  },

  subscribeProjectClose: (listener) => {
    get().projectCloseListeners.add(listener)
    return { dispose: () => get().projectCloseListeners.delete(listener) }
  },
}))

export function resolveEditorForPath(
  path: string,
  manifests: ExtensionManifest[],
  editors: Map<string, ComponentType<EditorPaneProps>>,
): { editorId: string; component: ComponentType<EditorPaneProps> } | null {
  for (const manifest of manifests) {
    for (const editor of manifest.contributes.editors ?? []) {
      const patterns = editor.filenamePatterns ?? []
      if (patterns.some((pattern) => matchGlob(pattern, path))) {
        const component = editors.get(editor.id)
        if (component) return { editorId: editor.id, component }
      }
    }
  }
  return null
}

export { matchGlob }

export type { EditorDocument }
