import type {
  DocumentChangeEvent,
  EditorDocument,
  EditorPaneProps,
  ExtensionManifest,
  OpenDocumentOptions,
  PaletteModeProvider,
  ProjectInfo,
  SettingsSectionProps,
  StatusBarAlignment,
  StatusBarItem,
  StatusBarItemOptions,
  Uri,
  ViewBadge,
  ViewPaneProps,
} from '@4d/ide-extension-api'
import type { CodeEditorInstance } from '@4d/ui/code-editor'
import type { ComponentType, ReactNode } from 'react'
import { create } from 'zustand'
import { documentHistoryManager } from '../lib/document-history'
import {
  coerceLayout,
  createEditorGroup,
  type EditorGroup,
  type EditorLayoutNode,
  type EditorSplitSide,
  equalGroupSizes,
  findGroup,
  layoutFromGroupIds,
  leafLayout,
  MAX_EDITOR_GROUPS,
  normalizeGroupSizes,
  pruneLayoutToGroupIds,
  removeGroupFromLayout,
  replaceGroup,
  resizeGroupSizes,
  splitLayoutAtGroup,
  updateBranchSizes,
  updateTabsInAllGroups,
} from '../lib/editor-groups'
import { collapseDeepestExplorerLevel } from '../lib/explorer-collapse'
import { mergeExpandedPaths, projectRelativePath } from '../lib/explorer-reveal'
import { defaultEditorTabLabel } from '../lib/friendly-editor-tab-label'
import {
  DEFAULT_WORKBENCH_LAYOUT,
  loadWorkbenchLayout,
  saveWorkbenchLayout,
  WORKBENCH_LAYOUT_LIMITS,
} from '../lib/workbench-layout-storage'
import {
  confirmPreviewTabInList,
  insertTabBesideActive,
  moveTabInList,
  openPreviewTabInList,
  pinTabAtIndex,
  resolveActiveTabAfterBulkClose,
  resolveActiveTabAfterClose,
  unpinTabAtIndex,
  updateTabActivationOrder,
} from '../lib/workbench-tabs'
import { resolveEditor } from '../services/editor-registry'

export interface EditorTab {
  uri: Uri
  languageId: string
  label: string
  /** When set, overrides automatic editor selection for this tab. */
  editorId?: string | null
  isPinned?: boolean
  /** VS Code-style preview (single-click) tab — italic; replaced by the next preview. */
  isPreview?: boolean
  isDirty?: boolean
}

export type { EditorGroup }

export interface TextEditorAddonProps {
  document: EditorDocument
  onChange: (value: string) => void
  editor: CodeEditorInstance | null
}

export interface WorkbenchState {
  project: ProjectInfo | null
  /** Editor columns (1–4). Source of truth for open editors. */
  editorGroups: EditorGroup[]
  activeGroupId: string
  /** Editor columns/rows layout tree (leaves reference editorGroups). */
  editorLayout: EditorLayoutNode
  /** @deprecated Prefer sizes on editorLayout branches; kept for session compat. */
  editorGroupSizes: number[]
  /** Active group's tabs (mirrored for existing consumers). */
  tabs: EditorTab[]
  activeTabUri: string | null
  /** Most-recently-used tab paths in the active group (active tab first). */
  tabActivationOrder: string[]
  manifests: ExtensionManifest[]
  editors: Map<string, ComponentType<EditorPaneProps>>
  sidebarViews: Map<string, ComponentType<ViewPaneProps>>
  panelViews: Map<string, ComponentType<ViewPaneProps>>
  panelViewTitles: Map<string, string>
  /** Activity-bar badges keyed by sidebar/panel view id. */
  viewBadges: Map<string, ViewBadge>
  activeSidebarView: string | null
  activePanel: string | null
  panelVisible: boolean
  /**
   * Per-panel UI state (e.g. git history sub-tab). Survives project session restore.
   * Keyed by panel view id (`workbench.output`, `4d.git.history`, …).
   */
  panelViewState: Record<string, Record<string, unknown>>
  sidebarWidth: number
  panelHeight: number
  settingsNavWidth: number
  terminalSessionListWidth: number
  settingsSections: Map<string, ComponentType<SettingsSectionProps>>
  activeSettingsSection: string | null
  editorViewStates: Record<string, unknown>
  /** Project-relative folder paths expanded in the explorer tree. */
  explorerExpandedPaths: string[]
  /** Project-relative path highlighted after Reveal in Explorer. */
  explorerRevealedPath: string | null
  statusItems: Map<string, StatusBarItem>
  /** Custom React status-bar slots (keyed by contribution id). */
  statusBarComponents: Map<
    string,
    {
      id: string
      alignment: StatusBarAlignment
      priority: number
      component: ComponentType
    }
  >
  /** Extension-owned command-palette submode providers (keyed by mode id). */
  paletteModeProviders: Map<string, PaletteModeProvider>
  toast: {
    type: 'info' | 'error'
    message: string
    id?: string
    /** Auto-dismiss ms; `0` = sticky until dismissed. */
    duration?: number
    action?: { label: string; onClick: () => void; icon?: ReactNode }
  } | null
  /** When set, WorkbenchToastBridge dismisses the matching UI toast id. */
  toastDismissId: string | null
  commandHandlers: Map<string, (...args: unknown[]) => unknown>
  documentListeners: Set<(event: DocumentChangeEvent) => void>
  projectOpenListeners: Set<(project: ProjectInfo) => void>
  projectCloseListeners: Set<() => void>
  /** Overlays rendered on top of the built-in text editor (e.g. git merge conflicts). */
  textEditorAddons: Map<string, ComponentType<TextEditorAddonProps>>
  /** True while opening a project and restoring its session (show splash). */
  isRestoringSession: boolean
  /** Splash copy while `isRestoringSession` (ignored during host boot). */
  splashMessageKey: 'splash.opening' | 'splash.restoring'
}

type GroupScopedOptions = { groupId?: string }

export interface WorkbenchActions {
  registerExtensions: (manifests: ExtensionManifest[]) => void
  registerEditor: (id: string, component: ComponentType<EditorPaneProps>) => void
  unregisterEditor: (id: string) => void
  registerTextEditorAddon: (id: string, component: ComponentType<TextEditorAddonProps>) => void
  unregisterTextEditorAddon: (id: string) => void
  registerView: (
    location: 'sidebar' | 'panel',
    id: string,
    component: ComponentType<ViewPaneProps>
  ) => void
  unregisterView: (location: 'sidebar' | 'panel', id: string) => void
  setViewBadge: (viewId: string, badge: ViewBadge | null) => void
  setProject: (project: ProjectInfo | null, options?: { clearTabs?: boolean }) => void
  setRestoringSession: (
    restoring: boolean,
    messageKey?: 'splash.opening' | 'splash.restoring'
  ) => void
  applyRestoredSession: (session: {
    tabs: EditorTab[]
    activeTabUri: string | null
    editorGroups?: EditorGroup[]
    activeGroupId?: string
    editorGroupSizes?: number[]
    editorLayout?: EditorLayoutNode
    activeSidebarView: string | null
    activeSettingsSection: string | null
    activePanel: string | null
    panelVisible: boolean
    panelViewState?: Record<string, Record<string, unknown>>
    editorViewStates: Record<string, unknown>
    explorerExpandedPaths: string[]
  }) => void
  setPanelViewState: (panelId: string, patch: Record<string, unknown>) => void
  setExplorerPathExpanded: (relativePath: string, expanded: boolean) => void
  collapseAllExplorer: () => void
  revealInExplorer: (absolutePath: string) => boolean
  clearExplorerReveal: () => void
  /** Close tabs whose path equals or is under `absolutePath` (file or folder). */
  closeTabsMatchingPath: (absolutePath: string, options?: { force?: boolean }) => void
  setEditorViewState: (path: string, state: unknown) => void
  openTab: (
    uri: Uri,
    languageId: string,
    options?: OpenDocumentOptions & GroupScopedOptions
  ) => void
  /** Turn a preview tab into a permanent editor (double-click / edit). */
  confirmTab: (uri: Uri, options?: GroupScopedOptions) => void
  setTabEditor: (uri: Uri, editorId: string | null) => void
  updateTabLanguage: (uri: Uri, languageId: string) => void
  closeTab: (uri: Uri, options?: GroupScopedOptions & { force?: boolean }) => void
  closeOtherTabs: (uri: Uri, options?: GroupScopedOptions) => void
  closeTabsToLeft: (uri: Uri, options?: GroupScopedOptions) => void
  closeAllTabs: (options?: GroupScopedOptions) => void
  /** Close unpinned tabs that are not dirty (VS Code “Close Saved”). */
  closeSavedTabs: (options?: GroupScopedOptions & { isDirty?: (path: string) => boolean }) => void
  closeTabsToRight: (uri: Uri, options?: GroupScopedOptions) => void
  pinTab: (uri: Uri, options?: GroupScopedOptions) => void
  unpinTab: (uri: Uri, options?: GroupScopedOptions) => void
  togglePinTab: (uri: Uri, options?: GroupScopedOptions) => void
  pinAllTabs: (options?: GroupScopedOptions) => void
  unpinAllTabs: (options?: GroupScopedOptions) => void
  moveTab: (fromIndex: number, toIndex: number, options?: GroupScopedOptions) => void
  setActiveTab: (uri: Uri, options?: GroupScopedOptions) => void
  setActiveGroup: (groupId: string) => void
  splitEditorRight: (options?: GroupScopedOptions) => boolean
  /** Insert an empty group on `side` of `besideGroupId`. Returns new group id, or null if at max. */
  insertEditorGroup: (besideGroupId: string, side: EditorSplitSide) => string | null
  /** Move a tab from one group to another (closes empty source groups). */
  moveTabToGroup: (path: string, fromGroupId: string, toGroupId: string) => boolean
  adjustEditorGroupSize: (
    branchId: string,
    leftIndex: number,
    deltaPx: number,
    containerSize: number
  ) => void
  setActiveSidebarView: (id: string) => void
  setActivePanel: (id: string | null) => void
  togglePanel: () => void
  setPanelVisible: (visible: boolean) => void
  adjustSidebarWidth: (delta: number) => void
  adjustPanelHeight: (delta: number) => void
  adjustSettingsNavWidth: (delta: number) => void
  adjustTerminalSessionListWidth: (delta: number) => void
  resetSidebarWidth: () => void
  resetPanelHeight: () => void
  resetSettingsNavWidth: () => void
  resetTerminalSessionListWidth: () => void
  registerSettingsSection: (id: string, component: ComponentType<SettingsSectionProps>) => void
  unregisterSettingsSection: (id: string) => void
  setActiveSettingsSection: (id: string | null) => void
  setStatusItem: (id: string, text: string, options?: StatusBarItemOptions) => void
  removeStatusItem: (id: string) => void
  registerStatusBarComponent: (
    id: string,
    component: ComponentType,
    options?: Pick<StatusBarItemOptions, 'alignment' | 'priority'>
  ) => void
  unregisterStatusBarComponent: (id: string) => void
  registerPaletteMode: (modeId: string, provider: PaletteModeProvider) => void
  unregisterPaletteMode: (modeId: string) => void
  setToast: (toast: WorkbenchState['toast']) => void
  dismissToast: (id: string) => void
  registerCommand: (id: string, handler: (...args: unknown[]) => unknown) => void
  unregisterCommand: (id: string) => void
  executeCommand: (id: string, ...args: unknown[]) => Promise<unknown>
  onDocumentChange: (event: DocumentChangeEvent) => void
  subscribeDocumentChange: (listener: (event: DocumentChangeEvent) => void) => {
    dispose: () => void
  }
  subscribeProjectOpen: (listener: (project: ProjectInfo) => void) => { dispose: () => void }
  subscribeProjectClose: (listener: () => void) => { dispose: () => void }
}

export type WorkbenchStore = typeof useWorkbenchStore

const initialLayout =
  typeof window !== 'undefined' ? loadWorkbenchLayout() : DEFAULT_WORKBENCH_LAYOUT

function persistLayout(
  state: Pick<
    WorkbenchState,
    'sidebarWidth' | 'panelHeight' | 'settingsNavWidth' | 'terminalSessionListWidth'
  >
) {
  saveWorkbenchLayout({
    sidebarWidth: state.sidebarWidth,
    panelHeight: state.panelHeight,
    settingsNavWidth: state.settingsNavWidth,
    terminalSessionListWidth: state.terminalSessionListWidth,
  })
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)))
}

function emptyGroupsState() {
  const group = createEditorGroup({ id: 'eg-main' })
  return {
    editorGroups: [group],
    activeGroupId: group.id,
    editorLayout: leafLayout(group.id),
    editorGroupSizes: [1],
    tabs: group.tabs,
    activeTabUri: group.activeTabUri,
    tabActivationOrder: group.tabActivationOrder,
  }
}

function syncedFromGroups(
  groups: EditorGroup[],
  activeGroupId: string,
  layout: EditorLayoutNode,
  sizes?: number[]
): Pick<
  WorkbenchState,
  | 'editorGroups'
  | 'activeGroupId'
  | 'editorLayout'
  | 'editorGroupSizes'
  | 'tabs'
  | 'activeTabUri'
  | 'tabActivationOrder'
> {
  const active =
    findGroup(groups, activeGroupId) ?? groups[0] ?? createEditorGroup({ id: 'eg-main' })
  return {
    editorGroups: groups.length > 0 ? groups : [active],
    activeGroupId: active.id,
    editorLayout: coerceLayout(layout),
    editorGroupSizes: normalizeGroupSizes(sizes ?? equalGroupSizes(groups.length), groups.length),
    tabs: active.tabs,
    activeTabUri: active.activeTabUri,
    tabActivationOrder: active.tabActivationOrder,
  }
}

function resolveGroupId(state: WorkbenchState, groupId?: string): string {
  if (groupId && findGroup(state.editorGroups, groupId)) return groupId
  return state.activeGroupId
}

export const useWorkbenchStore = create<WorkbenchState & WorkbenchActions>((set, get) => ({
  project: null,
  ...emptyGroupsState(),
  manifests: [],
  editors: new Map(),
  sidebarViews: new Map(),
  panelViews: new Map(),
  panelViewTitles: new Map(),
  viewBadges: new Map(),
  activeSidebarView: null,
  activePanel: null,
  panelVisible: false,
  panelViewState: {},
  sidebarWidth: initialLayout.sidebarWidth,
  panelHeight: initialLayout.panelHeight,
  settingsNavWidth: initialLayout.settingsNavWidth,
  terminalSessionListWidth: initialLayout.terminalSessionListWidth,
  settingsSections: new Map(),
  activeSettingsSection: null,
  editorViewStates: {},
  explorerExpandedPaths: [],
  explorerRevealedPath: null,
  statusItems: new Map(),
  statusBarComponents: new Map(),
  paletteModeProviders: new Map(),
  toast: null,
  toastDismissId: null,
  commandHandlers: new Map(),
  documentListeners: new Set(),
  projectOpenListeners: new Set(),
  projectCloseListeners: new Set(),
  textEditorAddons: new Map(),
  isRestoringSession: false,
  splashMessageKey: 'splash.restoring',

  setRestoringSession: (restoring, messageKey) => {
    set({
      isRestoringSession: restoring,
      ...(messageKey !== undefined
        ? { splashMessageKey: messageKey }
        : restoring
          ? { splashMessageKey: 'splash.restoring' }
          : {}),
    })
  },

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
      activeSidebarView: get().activeSidebarView ?? sidebar[0] ?? null,
      activeSettingsSection: get().activeSettingsSection ?? settingsSections[0]?.id ?? null,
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

  registerTextEditorAddon: (id, component) => {
    const textEditorAddons = new Map(get().textEditorAddons)
    textEditorAddons.set(id, component)
    set({ textEditorAddons })
  },

  unregisterTextEditorAddon: (id) => {
    const textEditorAddons = new Map(get().textEditorAddons)
    textEditorAddons.delete(id)
    set({ textEditorAddons })
  },

  registerView: (location, id, component) => {
    if (location === 'sidebar') {
      const sidebarViews = new Map(get().sidebarViews)
      sidebarViews.set(id, component)
      set({ sidebarViews, activeSidebarView: get().activeSidebarView ?? id })
      return
    }
    const panelViews = new Map(get().panelViews)
    panelViews.set(id, component)
    set({ panelViews })
  },

  unregisterView: (location, id) => {
    if (location === 'sidebar') {
      const sidebarViews = new Map(get().sidebarViews)
      sidebarViews.delete(id)
      set({ sidebarViews })
      return
    }
    const panelViews = new Map(get().panelViews)
    panelViews.delete(id)
    set({ panelViews })
  },

  setViewBadge: (viewId, badge) => {
    const viewBadges = new Map(get().viewBadges)
    if (!badge || !Number.isFinite(badge.value) || badge.value <= 0) {
      viewBadges.delete(viewId)
    } else {
      viewBadges.set(viewId, {
        value: Math.floor(badge.value),
        tooltip: badge.tooltip,
        severity: badge.severity,
      })
    }
    set({ viewBadges })
  },

  setProject: (project, options) => {
    const clearTabs = options?.clearTabs !== false
    set({
      project,
      ...(clearTabs
        ? {
            ...emptyGroupsState(),
            editorViewStates: {},
            explorerExpandedPaths: [],
            explorerRevealedPath: null,
          }
        : {}),
    })
    if (project) {
      for (const listener of get().projectOpenListeners) listener(project)
    } else {
      for (const listener of get().projectCloseListeners) listener()
    }
  },

  applyRestoredSession: (session) => {
    let groups = session.editorGroups
    let activeGroupId = session.activeGroupId
    let sizes = session.editorGroupSizes

    if (!groups?.length) {
      const group = createEditorGroup({
        id: 'eg-main',
        tabs: session.tabs,
        activeTabUri: session.activeTabUri,
        tabActivationOrder:
          session.activeTabUri !== null
            ? updateTabActivationOrder(
                session.tabs.map((tab) => tab.uri.path),
                session.activeTabUri
              )
            : session.tabs.map((tab) => tab.uri.path),
      })
      groups = [group]
      activeGroupId = group.id
      sizes = [1]
    }

    const resolvedActive =
      activeGroupId && findGroup(groups, activeGroupId) ? activeGroupId : groups[0]?.id

    const groupIdSet = new Set(groups.map((group) => group.id))
    const restoredLayout =
      session.editorLayout != null ? pruneLayoutToGroupIds(session.editorLayout, groupIdSet) : null
    const layout = restoredLayout ?? layoutFromGroupIds(groups.map((g) => g.id))

    set({
      ...syncedFromGroups(groups, resolvedActive, layout, sizes),
      activeSidebarView: session.activeSidebarView,
      activeSettingsSection: session.activeSettingsSection,
      activePanel: session.activePanel,
      panelVisible: session.panelVisible,
      panelViewState: session.panelViewState ?? {},
      editorViewStates: session.editorViewStates,
      explorerExpandedPaths: session.explorerExpandedPaths,
    })
  },

  setPanelViewState: (panelId, patch) => {
    const prev = get().panelViewState[panelId] ?? {}
    set({
      panelViewState: {
        ...get().panelViewState,
        [panelId]: { ...prev, ...patch },
      },
    })
  },

  setExplorerPathExpanded: (relativePath, expanded) => {
    const current = get().explorerExpandedPaths
    const has = current.includes(relativePath)
    if (expanded && !has) {
      set({ explorerExpandedPaths: [...current, relativePath] })
      return
    }
    if (!expanded && has) {
      set({ explorerExpandedPaths: current.filter((path) => path !== relativePath) })
    }
  },

  revealInExplorer: (absolutePath) => {
    const project = get().project
    if (!project) return false
    const relative = projectRelativePath(project.rootPath || project.projectDir, absolutePath)
    if (relative == null) return false
    set({
      activeSidebarView: '4d.explorer',
      explorerExpandedPaths: mergeExpandedPaths(get().explorerExpandedPaths, relative),
      explorerRevealedPath: relative,
    })
    return true
  },

  collapseAllExplorer: () => {
    const next = collapseDeepestExplorerLevel(get().explorerExpandedPaths)
    set({ explorerExpandedPaths: next, explorerRevealedPath: null })
  },

  closeTabsMatchingPath: (absolutePath, options) => {
    const normalized = absolutePath.replace(/\\/g, '/')
    const prefix = `${normalized}/`
    const state = get()
    for (const group of state.editorGroups) {
      for (const tab of [...group.tabs]) {
        const path = tab.uri.path.replace(/\\/g, '/')
        if (path === normalized || path.startsWith(prefix)) {
          get().closeTab(tab.uri, { groupId: group.id, force: options?.force })
        }
      }
    }
  },

  clearExplorerReveal: () => set({ explorerRevealedPath: null }),

  setEditorViewState: (path, state) => {
    set({ editorViewStates: { ...get().editorViewStates, [path]: state } })
  },

  openTab: (uri, languageId, options) => {
    const state = get()
    const groupId = resolveGroupId(state, options?.groupId)
    const group = findGroup(state.editorGroups, groupId)
    if (!group) return

    const existingIndex = group.tabs.findIndex((tab) => tab.uri.path === uri.path)
    const editorId = options?.editorId
    const asPreview = options?.preview === true

    let tabs: EditorTab[]
    let activationOrder = group.tabActivationOrder

    const label = options?.label?.trim() || defaultEditorTabLabel(uri.path)

    if (existingIndex >= 0) {
      tabs = group.tabs.map((tab, index) => {
        if (index !== existingIndex) return tab
        return {
          ...tab,
          languageId,
          ...(options?.label?.trim() ? { label } : {}),
          ...(editorId !== undefined ? { editorId } : {}),
          // Permanent open confirms; preview open keeps current preview/permanent state.
          ...(asPreview ? {} : { isPreview: false }),
        }
      })
    } else if (asPreview) {
      const opened = openPreviewTabInList(
        group.tabs,
        {
          uri,
          languageId,
          label,
          isPinned: false,
          isPreview: true,
          editorId: editorId ?? null,
        },
        group.activeTabUri
      )
      tabs = opened.tabs
      if (opened.replacedPath) {
        activationOrder = activationOrder.filter((path) => path !== opened.replacedPath)
      }
    } else {
      tabs = insertTabBesideActive(
        group.tabs,
        {
          uri,
          languageId,
          label,
          isPinned: false,
          isPreview: false,
          editorId: editorId ?? null,
        },
        group.activeTabUri
      )
    }

    const nextGroup: EditorGroup = {
      ...group,
      tabs,
      activeTabUri: uri.path,
      tabActivationOrder: updateTabActivationOrder(activationOrder, uri.path),
    }

    set(
      syncedFromGroups(
        replaceGroup(state.editorGroups, groupId, nextGroup),
        groupId,
        state.editorLayout,
        state.editorGroupSizes
      )
    )
  },

  confirmTab: (uri, options) => {
    const state = get()
    const groupId = resolveGroupId(state, options?.groupId)
    const group = findGroup(state.editorGroups, groupId)
    if (!group) return
    const tab = group.tabs.find((item) => item.uri.path === uri.path)
    if (!tab?.isPreview) return

    set(
      syncedFromGroups(
        replaceGroup(state.editorGroups, groupId, {
          ...group,
          tabs: confirmPreviewTabInList(group.tabs, uri.path),
        }),
        groupId,
        state.editorLayout,
        state.editorGroupSizes
      )
    )
  },

  setTabEditor: (uri, editorId) => {
    set({
      ...syncedFromGroups(
        updateTabsInAllGroups(get().editorGroups, uri.path, (tab) => ({ ...tab, editorId })),
        get().activeGroupId,
        get().editorLayout,
        get().editorGroupSizes
      ),
    })
  },

  updateTabLanguage: (uri, languageId) => {
    set({
      ...syncedFromGroups(
        updateTabsInAllGroups(get().editorGroups, uri.path, (tab) => ({ ...tab, languageId })),
        get().activeGroupId,
        get().editorLayout,
        get().editorGroupSizes
      ),
    })
  },

  closeTab: (uri, options) => {
    const state = get()
    const groupId = resolveGroupId(state, options?.groupId)
    const group = findGroup(state.editorGroups, groupId)
    if (!group) return
    const tabIndex = group.tabs.findIndex((tab) => tab.uri.path === uri.path)
    const tab = group.tabs[tabIndex]
    if (!tab || (tab.isPinned && !options?.force)) return

    const remainingTabs = group.tabs.filter((item) => item.uri.path !== uri.path)
    let groups = replaceGroup(state.editorGroups, groupId, {
      ...group,
      tabs: remainingTabs,
      activeTabUri: resolveActiveTabAfterClose({
        activeTabUri: group.activeTabUri,
        closedPath: uri.path,
        closedIndex: tabIndex,
        remainingTabs,
        tabActivationOrder: group.tabActivationOrder,
      }),
      tabActivationOrder: group.tabActivationOrder.filter((path) => path !== uri.path),
    })

    let activeGroupId = groupId
    let sizes = state.editorGroupSizes
    let layout = state.editorLayout

    const emptied = findGroup(groups, groupId)
    if (emptied && emptied.tabs.length === 0 && groups.length > 1) {
      const index = groups.findIndex((g) => g.id === groupId)
      groups = groups.filter((g) => g.id !== groupId)
      sizes = equalGroupSizes(groups.length)
      layout = removeGroupFromLayout(layout, groupId) ?? layoutFromGroupIds(groups.map((g) => g.id))
      activeGroupId = groups[Math.max(0, index - 1)]?.id ?? groups[0]?.id
    }

    set(syncedFromGroups(groups, activeGroupId, layout, sizes))

    // Drop undo stack when the path is no longer open in any group.
    const stillOpen = groups.some((g) => g.tabs.some((t) => t.uri.path === uri.path))
    if (!stillOpen) documentHistoryManager.clear(uri.path)
  },

  closeOtherTabs: (uri, options) => {
    const state = get()
    const groupId = resolveGroupId(state, options?.groupId)
    const group = findGroup(state.editorGroups, groupId)
    if (!group) return
    const remainingTabs = group.tabs.filter((tab) => tab.uri.path === uri.path || tab.isPinned)
    set(
      syncedFromGroups(
        replaceGroup(state.editorGroups, groupId, {
          ...group,
          tabs: remainingTabs,
          activeTabUri: resolveActiveTabAfterBulkClose({
            activeTabUri: group.activeTabUri,
            remainingTabs,
            fallbackPath: uri.path,
          }),
        }),
        groupId,
        state.editorLayout,
        state.editorGroupSizes
      )
    )
  },

  closeTabsToLeft: (uri, options) => {
    const state = get()
    const groupId = resolveGroupId(state, options?.groupId)
    const group = findGroup(state.editorGroups, groupId)
    if (!group) return
    const tabIndex = group.tabs.findIndex((tab) => tab.uri.path === uri.path)
    if (tabIndex < 0) return
    const remainingTabs = group.tabs.filter((tab, index) => index >= tabIndex || tab.isPinned)
    set(
      syncedFromGroups(
        replaceGroup(state.editorGroups, groupId, {
          ...group,
          tabs: remainingTabs,
          activeTabUri: resolveActiveTabAfterBulkClose({
            activeTabUri: group.activeTabUri,
            remainingTabs,
          }),
        }),
        groupId,
        state.editorLayout,
        state.editorGroupSizes
      )
    )
  },

  closeAllTabs: (options) => {
    const state = get()
    const groupId = resolveGroupId(state, options?.groupId)
    const group = findGroup(state.editorGroups, groupId)
    if (!group) return
    const remainingTabs = group.tabs.filter((tab) => tab.isPinned)
    let groups = replaceGroup(state.editorGroups, groupId, {
      ...group,
      tabs: remainingTabs,
      activeTabUri: resolveActiveTabAfterBulkClose({
        activeTabUri: group.activeTabUri,
        remainingTabs,
      }),
    })
    let activeGroupId = groupId
    let sizes = state.editorGroupSizes
    let layout = state.editorLayout
    const emptied = findGroup(groups, groupId)
    if (emptied && emptied.tabs.length === 0 && groups.length > 1) {
      const index = groups.findIndex((g) => g.id === groupId)
      groups = groups.filter((g) => g.id !== groupId)
      sizes = equalGroupSizes(groups.length)
      layout = removeGroupFromLayout(layout, groupId) ?? layoutFromGroupIds(groups.map((g) => g.id))
      activeGroupId = groups[Math.max(0, index - 1)]?.id ?? groups[0]?.id
    }
    set(syncedFromGroups(groups, activeGroupId, layout, sizes))
  },

  closeSavedTabs: (options) => {
    const state = get()
    const groupId = resolveGroupId(state, options?.groupId)
    const group = findGroup(state.editorGroups, groupId)
    if (!group) return
    const remainingTabs = group.tabs.filter((tab) => {
      if (tab.isPinned) return true
      const dirty = options?.isDirty?.(tab.uri.path) ?? Boolean(tab.isDirty)
      return dirty
    })
    if (remainingTabs.length === group.tabs.length) return
    let groups = replaceGroup(state.editorGroups, groupId, {
      ...group,
      tabs: remainingTabs,
      activeTabUri: resolveActiveTabAfterBulkClose({
        activeTabUri: group.activeTabUri,
        remainingTabs,
      }),
      tabActivationOrder: group.tabActivationOrder.filter((path) =>
        remainingTabs.some((tab) => tab.uri.path === path)
      ),
    })
    let activeGroupId = groupId
    let sizes = state.editorGroupSizes
    let layout = state.editorLayout
    const emptied = findGroup(groups, groupId)
    if (emptied && emptied.tabs.length === 0 && groups.length > 1) {
      const index = groups.findIndex((g) => g.id === groupId)
      groups = groups.filter((g) => g.id !== groupId)
      sizes = equalGroupSizes(groups.length)
      layout = removeGroupFromLayout(layout, groupId) ?? layoutFromGroupIds(groups.map((g) => g.id))
      activeGroupId = groups[Math.max(0, index - 1)]?.id ?? groups[0]?.id
    }
    set(syncedFromGroups(groups, activeGroupId, layout, sizes))
  },

  closeTabsToRight: (uri, options) => {
    const state = get()
    const groupId = resolveGroupId(state, options?.groupId)
    const group = findGroup(state.editorGroups, groupId)
    if (!group) return
    const tabIndex = group.tabs.findIndex((tab) => tab.uri.path === uri.path)
    if (tabIndex < 0) return
    const remainingTabs = group.tabs.filter((tab, index) => index <= tabIndex || tab.isPinned)
    set(
      syncedFromGroups(
        replaceGroup(state.editorGroups, groupId, {
          ...group,
          tabs: remainingTabs,
          activeTabUri: resolveActiveTabAfterBulkClose({
            activeTabUri: group.activeTabUri,
            remainingTabs,
            fallbackPath: uri.path,
          }),
        }),
        groupId,
        state.editorLayout,
        state.editorGroupSizes
      )
    )
  },

  pinTab: (uri, options) => {
    const state = get()
    const groupId = resolveGroupId(state, options?.groupId)
    const group = findGroup(state.editorGroups, groupId)
    if (!group) return
    const tabIndex = group.tabs.findIndex((tab) => tab.uri.path === uri.path)
    if (tabIndex < 0) return
    set(
      syncedFromGroups(
        replaceGroup(state.editorGroups, groupId, {
          ...group,
          tabs: pinTabAtIndex(group.tabs, tabIndex),
        }),
        groupId,
        state.editorLayout,
        state.editorGroupSizes
      )
    )
  },

  unpinTab: (uri, options) => {
    const state = get()
    const groupId = resolveGroupId(state, options?.groupId)
    const group = findGroup(state.editorGroups, groupId)
    if (!group) return
    const tabIndex = group.tabs.findIndex((tab) => tab.uri.path === uri.path)
    if (tabIndex < 0) return
    set(
      syncedFromGroups(
        replaceGroup(state.editorGroups, groupId, {
          ...group,
          tabs: unpinTabAtIndex(group.tabs, tabIndex),
        }),
        groupId,
        state.editorLayout,
        state.editorGroupSizes
      )
    )
  },

  togglePinTab: (uri, options) => {
    const state = get()
    const groupId = resolveGroupId(state, options?.groupId)
    const group = findGroup(state.editorGroups, groupId)
    const tab = group?.tabs.find((item) => item.uri.path === uri.path)
    if (!tab) return
    if (tab.isPinned) get().unpinTab(uri, { groupId })
    else get().pinTab(uri, { groupId })
  },

  pinAllTabs: (options) => {
    const state = get()
    const groupId = resolveGroupId(state, options?.groupId)
    const group = findGroup(state.editorGroups, groupId)
    if (!group) return
    set(
      syncedFromGroups(
        replaceGroup(state.editorGroups, groupId, {
          ...group,
          tabs: group.tabs.map((tab) => ({ ...tab, isPinned: true })),
        }),
        groupId,
        state.editorLayout,
        state.editorGroupSizes
      )
    )
  },

  unpinAllTabs: (options) => {
    const state = get()
    const groupId = resolveGroupId(state, options?.groupId)
    const group = findGroup(state.editorGroups, groupId)
    if (!group) return
    set(
      syncedFromGroups(
        replaceGroup(state.editorGroups, groupId, {
          ...group,
          tabs: group.tabs.map((tab) => ({ ...tab, isPinned: false })),
        }),
        groupId,
        state.editorLayout,
        state.editorGroupSizes
      )
    )
  },

  moveTab: (fromIndex, toIndex, options) => {
    const state = get()
    const groupId = resolveGroupId(state, options?.groupId)
    const group = findGroup(state.editorGroups, groupId)
    if (!group) return
    const nextTabs = moveTabInList(group.tabs, fromIndex, toIndex)
    if (!nextTabs) return
    set(
      syncedFromGroups(
        replaceGroup(state.editorGroups, groupId, { ...group, tabs: nextTabs }),
        groupId,
        state.editorLayout,
        state.editorGroupSizes
      )
    )
  },

  setActiveTab: (uri, options) => {
    const state = get()
    const groupId = resolveGroupId(state, options?.groupId)
    const group = findGroup(state.editorGroups, groupId)
    if (!group?.tabs.some((tab) => tab.uri.path === uri.path)) return
    set(
      syncedFromGroups(
        replaceGroup(state.editorGroups, groupId, {
          ...group,
          activeTabUri: uri.path,
          tabActivationOrder: updateTabActivationOrder(group.tabActivationOrder, uri.path),
        }),
        groupId,
        state.editorLayout,
        state.editorGroupSizes
      )
    )
  },

  setActiveGroup: (groupId) => {
    const state = get()
    if (!findGroup(state.editorGroups, groupId)) return
    set(syncedFromGroups(state.editorGroups, groupId, state.editorLayout, state.editorGroupSizes))
  },

  splitEditorRight: (options) => {
    const state = get()
    if (state.editorGroups.length >= MAX_EDITOR_GROUPS) return false
    const groupId = resolveGroupId(state, options?.groupId)
    const group = findGroup(state.editorGroups, groupId)
    if (!group) return false
    const activeTab = group.tabs.find((tab) => tab.uri.path === group.activeTabUri)
    const newGroup = createEditorGroup(
      activeTab
        ? {
            tabs: [{ ...activeTab }],
            activeTabUri: activeTab.uri.path,
            tabActivationOrder: [activeTab.uri.path],
          }
        : undefined
    )
    const groups = [...state.editorGroups, newGroup]
    const layout = splitLayoutAtGroup(state.editorLayout, groupId, newGroup.id, 'right')
    set(syncedFromGroups(groups, newGroup.id, layout, equalGroupSizes(groups.length)))
    return true
  },

  insertEditorGroup: (besideGroupId, side) => {
    const state = get()
    if (state.editorGroups.length >= MAX_EDITOR_GROUPS) return null
    if (!findGroup(state.editorGroups, besideGroupId)) return null
    const newGroup = createEditorGroup()
    const groups = [...state.editorGroups, newGroup]
    const layout = splitLayoutAtGroup(state.editorLayout, besideGroupId, newGroup.id, side)
    set(syncedFromGroups(groups, newGroup.id, layout, equalGroupSizes(groups.length)))
    return newGroup.id
  },

  moveTabToGroup: (path, fromGroupId, toGroupId) => {
    const state = get()
    if (fromGroupId === toGroupId) {
      const group = findGroup(state.editorGroups, toGroupId)
      if (!group?.tabs.some((tab) => tab.uri.path === path)) return false
      set(
        syncedFromGroups(
          replaceGroup(state.editorGroups, toGroupId, {
            ...group,
            activeTabUri: path,
            tabActivationOrder: updateTabActivationOrder(group.tabActivationOrder, path),
          }),
          toGroupId,
          state.editorLayout,
          state.editorGroupSizes
        )
      )
      return true
    }

    const fromGroup = findGroup(state.editorGroups, fromGroupId)
    const toGroup = findGroup(state.editorGroups, toGroupId)
    if (!fromGroup || !toGroup) return false
    const tabIndex = fromGroup.tabs.findIndex((tab) => tab.uri.path === path)
    const tab = fromGroup.tabs[tabIndex]
    if (!tab) return false

    const remainingTabs = fromGroup.tabs.filter((item) => item.uri.path !== path)
    let groups = replaceGroup(state.editorGroups, fromGroupId, {
      ...fromGroup,
      tabs: remainingTabs,
      activeTabUri: resolveActiveTabAfterClose({
        activeTabUri: fromGroup.activeTabUri,
        closedPath: path,
        closedIndex: tabIndex,
        remainingTabs,
        tabActivationOrder: fromGroup.tabActivationOrder,
      }),
      tabActivationOrder: fromGroup.tabActivationOrder.filter((p) => p !== path),
    })

    const target = findGroup(groups, toGroupId)
    if (!target) return false
    if (target.tabs.some((t) => t.uri.path === path)) {
      groups = replaceGroup(groups, toGroupId, {
        ...target,
        activeTabUri: path,
        tabActivationOrder: updateTabActivationOrder(target.tabActivationOrder, path),
      })
    } else {
      groups = replaceGroup(groups, toGroupId, {
        ...target,
        tabs: insertTabBesideActive(target.tabs, { ...tab }, target.activeTabUri),
        activeTabUri: path,
        tabActivationOrder: updateTabActivationOrder(target.tabActivationOrder, path),
      })
    }

    let sizes = state.editorGroupSizes
    let layout = state.editorLayout
    let activeGroupId = toGroupId
    const emptied = findGroup(groups, fromGroupId)
    if (emptied && emptied.tabs.length === 0 && groups.length > 1) {
      const emptyIndex = groups.findIndex((g) => g.id === fromGroupId)
      groups = groups.filter((g) => g.id !== fromGroupId)
      sizes = equalGroupSizes(groups.length)
      layout =
        removeGroupFromLayout(layout, fromGroupId) ?? layoutFromGroupIds(groups.map((g) => g.id))
      if (!findGroup(groups, activeGroupId)) {
        activeGroupId = groups[Math.max(0, emptyIndex - 1)]?.id ?? groups[0]?.id
      }
    }

    set(syncedFromGroups(groups, activeGroupId, layout, sizes))
    return true
  },

  adjustEditorGroupSize: (branchId, leftIndex, deltaPx, containerSize) => {
    if (containerSize <= 0) return
    const state = get()
    const branch =
      state.editorLayout.type === 'branch' && state.editorLayout.id === branchId
        ? state.editorLayout
        : null
    // Walk tree to find branch sizes to resize
    const findSizes = (node: EditorLayoutNode): number[] | null => {
      if (node.type === 'leaf') return null
      if (node.id === branchId) return node.sizes
      for (const child of node.children) {
        const found = findSizes(child)
        if (found) return found
      }
      return null
    }
    const currentSizes = findSizes(state.editorLayout)
    if (!currentSizes) {
      // Fallback: flat horizontal root sizes for session-compat layouts
      void branch
      const sizes = resizeGroupSizes(state.editorGroupSizes, leftIndex, deltaPx / containerSize)
      set({ editorGroupSizes: sizes })
      return
    }
    const sizes = resizeGroupSizes(currentSizes, leftIndex, deltaPx / containerSize)
    set({
      editorLayout: updateBranchSizes(state.editorLayout, branchId, sizes),
      editorGroupSizes: sizes,
    })
  },

  setActiveSidebarView: (id) => {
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

  setPanelVisible: (visible) => {
    if (visible) {
      const nextPanel = get().activePanel ?? 'workbench.output'
      set({ panelVisible: true, activePanel: nextPanel })
      return
    }
    set({ panelVisible: false })
  },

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

  adjustTerminalSessionListWidth: (delta) => {
    const { min, max } = WORKBENCH_LAYOUT_LIMITS.terminalSessionListWidth
    // Handle sits to the left of the list: dragging right shrinks it.
    const terminalSessionListWidth = clamp(get().terminalSessionListWidth - delta, min, max)
    set({ terminalSessionListWidth })
    persistLayout({ ...get(), terminalSessionListWidth })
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

  resetTerminalSessionListWidth: () => {
    const terminalSessionListWidth = DEFAULT_WORKBENCH_LAYOUT.terminalSessionListWidth
    set({ terminalSessionListWidth })
    persistLayout({ ...get(), terminalSessionListWidth })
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

  setStatusItem: (id, text, options) => {
    const trimmed = text.trim()
    if (!trimmed) {
      get().removeStatusItem(id)
      return
    }
    const contribution = get()
      .manifests.flatMap((m) => m.contributes.statusBar ?? [])
      .find((item) => item.id === id)
    const alignment =
      options?.alignment ?? contribution?.alignment ?? (id.startsWith('right.') ? 'right' : 'left')
    const priority = options?.priority ?? contribution?.priority ?? 0
    const severity = options?.severity ?? 'default'
    const statusItems = new Map(get().statusItems)
    statusItems.set(id, {
      id,
      text: trimmed,
      alignment,
      priority,
      severity,
      tooltip: options?.tooltip,
      command: options?.command,
    })
    set({ statusItems })
  },

  removeStatusItem: (id) => {
    const statusItems = new Map(get().statusItems)
    statusItems.delete(id)
    set({ statusItems })
  },

  registerStatusBarComponent: (id, component, options) => {
    const contribution = get()
      .manifests.flatMap((m) => m.contributes.statusBar ?? [])
      .find((item) => item.id === id)
    const alignment = options?.alignment ?? contribution?.alignment ?? 'right'
    const priority = options?.priority ?? contribution?.priority ?? 0
    const statusBarComponents = new Map(get().statusBarComponents)
    statusBarComponents.set(id, { id, alignment, priority, component })
    set({ statusBarComponents })
  },

  unregisterStatusBarComponent: (id) => {
    const statusBarComponents = new Map(get().statusBarComponents)
    statusBarComponents.delete(id)
    set({ statusBarComponents })
  },

  registerPaletteMode: (modeId, provider) => {
    const paletteModeProviders = new Map(get().paletteModeProviders)
    paletteModeProviders.set(modeId, provider)
    set({ paletteModeProviders })
  },

  unregisterPaletteMode: (modeId) => {
    const paletteModeProviders = new Map(get().paletteModeProviders)
    paletteModeProviders.delete(modeId)
    set({ paletteModeProviders })
  },

  setToast: (toast) => set({ toast }),
  dismissToast: (id) => set({ toastDismissId: id }),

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
    const path = event.uri.path
    const groups = get().editorGroups
    let changed = false
    const nextGroups = groups.map((group) => {
      let groupChanged = false
      const tabs = group.tabs.map((tab) => {
        if (tab.uri.path !== path) return tab
        const nextDirty = event.isDirty
        const dirtyChanged = tab.isDirty !== nextDirty
        const confirmPreview = nextDirty && tab.isPreview
        // Force a tab update when disk-deleted state flips so strikethrough refreshes
        // even if the buffer was already dirty.
        if (!dirtyChanged && !confirmPreview && event.deletedFromDisk === undefined) return tab
        groupChanged = true
        changed = true
        return {
          ...tab,
          isDirty: nextDirty,
          ...(confirmPreview ? { isPreview: false } : {}),
        }
      })
      return groupChanged ? { ...group, tabs } : group
    })
    if (changed) {
      set(
        syncedFromGroups(
          nextGroups,
          get().activeGroupId,
          get().editorLayout,
          get().editorGroupSizes
        )
      )
    }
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
  languageId: string,
  manifests: ExtensionManifest[],
  editors: Map<string, ComponentType<EditorPaneProps>>,
  options?: {
    editorId?: string | null
    projectDir?: string | null
  }
): {
  editorId: string
  component: ComponentType<EditorPaneProps>
  documentHistory?: boolean
} | null {
  const resolved = resolveEditor({
    path,
    languageId,
    editorId: options?.editorId,
    projectDir: options?.projectDir,
    manifests,
    editors,
  })
  if (!resolved) return null
  return {
    editorId: resolved.editorId,
    component: resolved.component,
    documentHistory: resolved.documentHistory,
  }
}

export { collectUniqueTabs, MAX_EDITOR_GROUPS, viewStateKey } from '../lib/editor-groups'
