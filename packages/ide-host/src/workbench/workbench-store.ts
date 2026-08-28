import type {
  DocumentChangeEvent,
  EditorDocument,
  EditorPaneProps,
  ExtensionManifest,
  OpenDocumentOptions,
  ProjectInfo,
  Uri,
  ViewPaneProps,
} from '@4d/ide-extension-api'
import type { ComponentType } from 'react'
import { create } from 'zustand'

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
  manifests: ExtensionManifest[]
  editors: Map<string, ComponentType<EditorPaneProps>>
  sidebarViews: Map<string, ComponentType<ViewPaneProps>>
  panelViews: Map<string, ComponentType<ViewPaneProps>>
  activeSidebarView: string | null
  activePanel: string | null
  panelVisible: boolean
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
  setProject: (project: ProjectInfo | null) => void
  openTab: (uri: Uri, languageId: string, options?: OpenDocumentOptions) => void
  closeTab: (uri: Uri) => void
  closeOtherTabs: (uri: Uri) => void
  closeAllTabs: () => void
  closeTabsToRight: (uri: Uri) => void
  pinTab: (uri: Uri) => void
  setActiveTab: (uri: Uri) => void
  setActiveSidebarView: (id: string) => void
  setActivePanel: (id: string | null) => void
  togglePanel: () => void
  setPanelVisible: (visible: boolean) => void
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

export const useWorkbenchStore = create<WorkbenchState & WorkbenchActions>((set, get) => ({
  project: null,
  tabs: [],
  activeTabUri: null,
  manifests: [],
  editors: new Map(),
  sidebarViews: new Map(),
  panelViews: new Map(),
  activeSidebarView: null,
  activePanel: null,
  panelVisible: false,
  statusItems: new Map(),
  toast: null,
  commandHandlers: new Map(),
  documentListeners: new Set(),
  projectOpenListeners: new Set(),
  projectCloseListeners: new Set(),

  registerExtensions: (manifests) => {
    const sidebar = manifests.flatMap((m) => m.contributes.views?.sidebar?.map((v) => v.id) ?? [])
    set({
      manifests,
      activeSidebarView: sidebar[0] ?? null,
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

  setProject: (project) => {
    set({ project, tabs: [], activeTabUri: null })
    if (project) {
      for (const listener of get().projectOpenListeners) listener(project)
    } else {
      for (const listener of get().projectCloseListeners) listener()
    }
  },

  openTab: (uri, languageId) => {
    const tabs = [...get().tabs]
    const existing = tabs.find((t) => t.uri.path === uri.path)
    if (!existing) {
      tabs.push({ uri, languageId, label: fileName(uri.path), isPinned: false })
    }
    set({ tabs, activeTabUri: uri.path })
  },

  closeTab: (uri) => {
    const tab = get().tabs.find((t) => t.uri.path === uri.path)
    if (tab?.isPinned) return
    const tabs = get().tabs.filter((t) => t.uri.path !== uri.path)
    const activeTabUri =
      get().activeTabUri === uri.path ? (tabs.at(-1)?.uri.path ?? null) : get().activeTabUri
    set({ tabs, activeTabUri })
  },

  closeOtherTabs: (uri) => {
    const tabs = get().tabs.filter((t) => t.uri.path === uri.path || t.isPinned)
    set({ tabs, activeTabUri: uri.path })
  },

  closeAllTabs: () => {
    const tabs = get().tabs.filter((t) => t.isPinned)
    set({ tabs, activeTabUri: tabs.at(-1)?.uri.path ?? null })
  },

  closeTabsToRight: (uri) => {
    const index = get().tabs.findIndex((t) => t.uri.path === uri.path)
    if (index < 0) return
    const tabs = get().tabs.filter((t, i) => i <= index || t.isPinned)
    set({ tabs, activeTabUri: uri.path })
  },

  pinTab: (uri) => {
    const tabs = get().tabs.map((t) =>
      t.uri.path === uri.path ? { ...t, isPinned: !t.isPinned } : t,
    )
    set({ tabs })
  },

  setActiveTab: (uri) => set({ activeTabUri: uri.path }),

  setActiveSidebarView: (id) => set({ activeSidebarView: id }),

  setActivePanel: (id) => set({ activePanel: id, panelVisible: id !== null }),

  togglePanel: () => {
    const { panelVisible, activePanel, panelViews } = get()
    if (panelVisible) {
      set({ panelVisible: false })
      return
    }
    const nextPanel = activePanel ?? panelViews.keys().next().value ?? null
    set({ activePanel: nextPanel, panelVisible: nextPanel !== null })
  },

  setPanelVisible: (visible) => set({ panelVisible: visible }),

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

function matchGlob(pattern: string, path: string): boolean {
  const regex = new RegExp(
    `^${pattern.replace(/\*\*/g, '§§').replace(/\*/g, '[^/]*').replace(/§§/g, '.*').replace(/\./g, '\\.')}$`,
    'i',
  )
  return regex.test(path)
}

export type { EditorDocument }
