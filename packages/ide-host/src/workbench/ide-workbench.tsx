import { CODE_EDITOR_COMMAND_PALETTE_EVENT } from '@4d/ui'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ConfirmCloseDirtyTabProvider,
  useConfirmCloseDirtyTab,
} from '../hooks/use-confirm-close-dirty-tab'
import { useIdeShortcuts } from '../hooks/use-ide-shortcuts'
import { useRecentProjects } from '../hooks/use-recent-projects'
import { useIdeTranslation } from '../i18n/provider'
import { formatModShortcut } from '../lib/mod-key-label'
import { reloadIde } from '../lib/reload-ide'
import { useIdeTheme } from '../providers/theme-provider'
import {
  clearEditorNavigationHistory,
  navigateEditorBack,
  navigateEditorForward,
  recordTabNavigation,
} from '../services/editor-navigation'
import { ActivityBar } from './activity-bar'
import { AppWelcomeScreen } from './app-welcome-screen'
import { CommandPalette, type PaletteCommand, type PaletteMode } from './command-palette'
import type { EditorAreaProps } from './editor-area'
import { EditorGroupsArea } from './editor-groups-area'
import { PanelArea } from './panel-area'
import { ResizableHandle } from './resizable-handle'
import { SidebarArea } from './sidebar-area'
import { StatusBar } from './status-bar'
import { TERMINAL_PANEL_ID, useTerminalStore } from './terminal'
import { TitleBar } from './title-bar'
import { WorkbenchToastBridge } from './toast-bridge'
import { useWorkbenchStore } from './workbench-store'

export interface IdeWorkbenchProps extends EditorAreaProps {
  onOpenProject: () => void
  onOpenProjectPath: (path: string) => void
  onCloseProject: () => void
  onSaveAll: () => void
  /** Undo for custom editors with `documentHistory` (Cmd/Ctrl+Z). */
  onUndo?: () => void
  /** Redo for custom editors with `documentHistory` (Cmd/Ctrl+Shift+Z). */
  onRedo?: () => void
  /** Shown in the status bar center (from the app package version). */
  appVersion?: string
}

export function IdeWorkbench(props: IdeWorkbenchProps) {
  return (
    <ConfirmCloseDirtyTabProvider getDocument={props.getDocument}>
      <IdeWorkbenchInner {...props} />
    </ConfirmCloseDirtyTabProvider>
  )
}

function IdeWorkbenchInner({
  onOpenProject,
  onOpenProjectPath,
  onCloseProject,
  onSaveAll,
  onUndo,
  onRedo,
  appVersion,
  getDocument,
  documentsRevision,
  ensureDocumentOpen,
  lspRegistry,
  onChange,
  onSaveDocument,
}: IdeWorkbenchProps) {
  const { t } = useIdeTranslation()
  const { toggleTheme } = useIdeTheme()
  const {
    requestCloseTab,
    requestCloseOtherTabs,
    requestCloseTabsToLeft,
    requestCloseTabsToRight,
    requestCloseAllTabs,
  } = useConfirmCloseDirtyTab()
  const project = useWorkbenchStore((s) => s.project)
  const activeTabUri = useWorkbenchStore((s) => s.activeTabUri)
  const tabs = useWorkbenchStore((s) => s.tabs)
  const togglePanel = useWorkbenchStore((s) => s.togglePanel)
  const panelVisible = useWorkbenchStore((s) => s.panelVisible)
  const adjustSidebarWidth = useWorkbenchStore((s) => s.adjustSidebarWidth)
  const adjustPanelHeight = useWorkbenchStore((s) => s.adjustPanelHeight)
  const resetSidebarWidth = useWorkbenchStore((s) => s.resetSidebarWidth)
  const resetPanelHeight = useWorkbenchStore((s) => s.resetPanelHeight)
  const closeSavedTabs = useWorkbenchStore((s) => s.closeSavedTabs)
  const togglePinTab = useWorkbenchStore((s) => s.togglePinTab)
  const pinAllTabs = useWorkbenchStore((s) => s.pinAllTabs)
  const unpinAllTabs = useWorkbenchStore((s) => s.unpinAllTabs)
  const executeCommand = useWorkbenchStore((s) => s.executeCommand)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [paletteMode, setPaletteMode] = useState<PaletteMode>('home')
  const recents = useRecentProjects()

  const openPalette = useCallback((mode: PaletteMode = 'home') => {
    setPaletteMode(mode)
    setPaletteOpen(true)
  }, [])

  useEffect(() => {
    const showCommands = () => openPalette('commands')
    const goToFile = () => openPalette('files')
    const openPaletteMode = (modeId?: unknown) => {
      if (typeof modeId === 'string' && modeId) openPalette(modeId)
      else openPalette('home')
    }
    const store = useWorkbenchStore.getState()
    store.registerCommand('workbench.reload', reloadIde)
    store.registerCommand('workbench.showCommandPalette', showCommands)
    store.registerCommand('workbench.goToFile', goToFile)
    store.registerCommand('workbench.openPaletteMode', openPaletteMode)
    store.registerCommand('workbench.navigateBack', () => void navigateEditorBack())
    store.registerCommand('workbench.navigateForward', () => void navigateEditorForward())
    store.registerCommand('workbench.undo', () => onUndo?.())
    store.registerCommand('workbench.redo', () => onRedo?.())
    const onEditorPalette = (event: Event) => {
      event.preventDefault()
      showCommands()
    }
    window.addEventListener(CODE_EDITOR_COMMAND_PALETTE_EVENT, onEditorPalette)
    return () => {
      const next = useWorkbenchStore.getState()
      next.unregisterCommand('workbench.reload')
      next.unregisterCommand('workbench.showCommandPalette')
      next.unregisterCommand('workbench.goToFile')
      next.unregisterCommand('workbench.openPaletteMode')
      next.unregisterCommand('workbench.navigateBack')
      next.unregisterCommand('workbench.navigateForward')
      next.unregisterCommand('workbench.undo')
      next.unregisterCommand('workbench.redo')
      window.removeEventListener(CODE_EDITOR_COMMAND_PALETTE_EVENT, onEditorPalette)
    }
  }, [openPalette, onUndo, onRedo])

  useEffect(() => {
    if (!activeTabUri) return
    recordTabNavigation(activeTabUri)
  }, [activeTabUri])

  useEffect(() => {
    if (project) return
    clearEditorNavigationHistory()
  }, [project])

  const saveActive = useCallback(() => {
    const active = tabs.find((tab) => tab.uri.path === activeTabUri)
    if (active) void onSaveDocument(active.uri)
  }, [tabs, activeTabUri, onSaveDocument])

  const activeTab = useMemo(
    () => tabs.find((tab) => tab.uri.path === activeTabUri) ?? null,
    [tabs, activeTabUri]
  )

  const workbenchCommands = useMemo<PaletteCommand[]>(
    () => [
      {
        id: 'workbench.showCommandPalette',
        title: t('workbench.commandPalette'),
        category: t('commands.workbench'),
        shortcut: 'F1',
        run: () => openPalette('commands'),
      },
      {
        id: 'workbench.goToFile',
        title: t('palette.goToFile'),
        category: t('commands.workbench'),
        shortcut: '⌘P',
        run: () => openPalette('files'),
      },
      {
        id: 'workbench.openProject',
        title: t('app.openProject'),
        category: t('commands.workbench'),
        run: onOpenProject,
      },
      {
        id: 'workbench.closeProject',
        title: t('app.closeProject'),
        category: t('commands.workbench'),
        run: onCloseProject,
        when: () => useWorkbenchStore.getState().project != null,
      },
      {
        id: 'workbench.saveAll',
        title: t('workbench.saveAll'),
        category: t('commands.workbench'),
        run: onSaveAll,
        when: () => tabs.length > 0,
      },
      {
        id: 'workbench.save',
        title: t('workbench.save'),
        category: t('commands.editor'),
        run: saveActive,
        when: () => activeTabUri !== null,
      },
      {
        id: 'workbench.splitEditorRight',
        title: t('workbench.splitEditorRight'),
        category: t('commands.editor'),
        shortcut: '⌘\\',
        run: () => {
          useWorkbenchStore.getState().splitEditorRight()
        },
        when: () => activeTabUri !== null,
      },
      {
        id: 'workbench.navigateBack',
        title: t('workbench.navigateBack'),
        category: t('commands.editor'),
        shortcut: '⌃-',
        run: () => void navigateEditorBack(),
      },
      {
        id: 'workbench.navigateForward',
        title: t('workbench.navigateForward'),
        category: t('commands.editor'),
        shortcut: '⌃⇧-',
        run: () => void navigateEditorForward(),
      },
      {
        id: 'workbench.undo',
        title: t('workbench.undo'),
        category: t('commands.editor'),
        shortcut: '⌘Z',
        run: () => onUndo?.(),
        when: () => activeTabUri !== null,
      },
      {
        id: 'workbench.redo',
        title: t('workbench.redo'),
        category: t('commands.editor'),
        shortcut: '⇧⌘Z',
        run: () => onRedo?.(),
        when: () => activeTabUri !== null,
      },
      {
        id: 'workbench.closeTab',
        title: t('workbench.closeTab'),
        category: t('commands.editor'),
        shortcut: formatModShortcut({ key: 'W' }),
        run: () => {
          if (activeTab && !activeTab.isPinned) void requestCloseTab(activeTab.uri)
        },
        when: () => activeTab !== null && !activeTab.isPinned,
      },
      {
        id: 'workbench.closeOtherTabs',
        title: t('workbench.closeOtherTabs'),
        category: t('commands.editor'),
        run: () => {
          if (activeTab) void requestCloseOtherTabs(activeTab.uri)
        },
        when: () => activeTab !== null && tabs.length > 1,
      },
      {
        id: 'workbench.closeTabsToRight',
        title: t('workbench.closeTabsToRight'),
        category: t('commands.editor'),
        run: () => {
          if (activeTab) void requestCloseTabsToRight(activeTab.uri)
        },
        when: () => activeTab !== null && tabs.length > 1,
      },
      {
        id: 'workbench.closeTabsToLeft',
        title: t('workbench.closeTabsToLeft'),
        category: t('commands.editor'),
        run: () => {
          if (activeTab) void requestCloseTabsToLeft(activeTab.uri)
        },
        when: () => activeTab !== null && tabs.length > 1,
      },
      {
        id: 'workbench.closeSavedTabs',
        title: t('workbench.closeSavedTabs'),
        category: t('commands.editor'),
        run: () => {
          closeSavedTabs({
            isDirty: (path) => {
              const tab = tabs.find((entry) => entry.uri.path === path)
              if (!tab) return false
              return Boolean(getDocument?.(tab.uri)?.isDirty ?? tab.isDirty)
            },
          })
        },
        when: () =>
          tabs.some((tab) => {
            if (tab.isPinned) return false
            const dirty = getDocument?.(tab.uri)?.isDirty ?? tab.isDirty
            return !dirty
          }),
      },
      {
        id: 'workbench.closeAllTabs',
        title: t('workbench.closeAllTabs'),
        category: t('commands.editor'),
        run: () => void requestCloseAllTabs(),
        when: () => tabs.some((tab) => !tab.isPinned),
      },
      {
        id: 'workbench.pinTab',
        title: t('workbench.pinTab'),
        category: t('commands.editor'),
        run: () => {
          if (activeTab) togglePinTab(activeTab.uri)
        },
        when: () => activeTab !== null && !activeTab.isPinned,
      },
      {
        id: 'workbench.unpinTab',
        title: t('workbench.unpinTab'),
        category: t('commands.editor'),
        run: () => {
          if (activeTab) togglePinTab(activeTab.uri)
        },
        when: () => activeTab?.isPinned === true,
      },
      {
        id: 'workbench.pinAllTabs',
        title: t('workbench.pinAllTabs'),
        category: t('commands.editor'),
        run: pinAllTabs,
        when: () => tabs.some((tab) => !tab.isPinned),
      },
      {
        id: 'workbench.unpinAllTabs',
        title: t('workbench.unpinAllTabs'),
        category: t('commands.editor'),
        run: unpinAllTabs,
        when: () => tabs.some((tab) => tab.isPinned),
      },
      {
        id: 'workbench.openSettings',
        title: 'Open Settings',
        category: t('commands.workbench'),
        run: () => void executeCommand('4d.preferences.open'),
      },
      {
        id: 'workbench.showOutput',
        title: 'Show Output',
        category: t('commands.workbench'),
        run: () => useWorkbenchStore.getState().setActivePanel('workbench.output'),
      },
      {
        id: 'workbench.toggleTerminal',
        title: t('terminal.toggle'),
        category: t('commands.workbench'),
        shortcut: '⌘`',
        run: () => {
          const store = useWorkbenchStore.getState()
          if (store.panelVisible && store.activePanel === TERMINAL_PANEL_ID) {
            store.setPanelVisible(false)
            return
          }
          store.setActivePanel(TERMINAL_PANEL_ID)
        },
      },
      {
        id: 'workbench.newTerminal',
        title: t('terminal.new'),
        category: t('commands.workbench'),
        run: () => {
          void useTerminalStore.getState().spawnSession({})
        },
        when: () => project !== null,
      },
      {
        id: 'workbench.splitTerminal',
        title: t('terminal.split'),
        category: t('commands.workbench'),
        run: () => {
          void useTerminalStore.getState().spawnSession({ split: true })
        },
        when: () => project !== null && useTerminalStore.getState().activeSessionId != null,
      },
      {
        id: 'workbench.togglePanel',
        title: t('workbench.togglePanel'),
        category: t('commands.workbench'),
        run: togglePanel,
      },
      {
        id: 'workbench.toggleTheme',
        title: t('workbench.toggleTheme'),
        category: t('commands.workbench'),
        run: toggleTheme,
      },
      {
        id: 'workbench.reload',
        title: t('workbench.reload'),
        category: t('commands.workbench'),
        shortcut: '⇧⌘R',
        run: reloadIde,
      },
      {
        id: 'workbench.explorerRefresh',
        title: 'Refresh Explorer',
        category: t('commands.explorer'),
        run: () => void executeCommand('4d.explorer.refresh'),
        when: () => project !== null,
      },
    ],
    [
      t,
      openPalette,
      onOpenProject,
      onCloseProject,
      onSaveAll,
      onUndo,
      onRedo,
      saveActive,
      tabs,
      activeTab,
      activeTabUri,
      requestCloseTab,
      requestCloseOtherTabs,
      requestCloseTabsToLeft,
      requestCloseTabsToRight,
      requestCloseAllTabs,
      closeSavedTabs,
      togglePinTab,
      pinAllTabs,
      unpinAllTabs,
      togglePanel,
      toggleTheme,
      executeCommand,
      project,
      getDocument,
    ]
  )

  const recentCommands = useMemo<PaletteCommand[]>(
    () =>
      recents.map((entry) => ({
        id: `workbench.openRecent.${entry.projectFilePath}`,
        title: entry.name,
        category: t('commands.recentProjects'),
        run: () => onOpenProjectPath(entry.projectFilePath),
      })),
    [recents, onOpenProjectPath, t]
  )

  const paletteCommands = useMemo(
    () => [...recentCommands, ...workbenchCommands],
    [recentCommands, workbenchCommands]
  )

  useIdeShortcuts({
    onOpenPalette: openPalette,
    onOpenProject,
    onSaveAll,
    onSaveActive: saveActive,
    onCloseActiveTab: () => {
      if (activeTab && !activeTab.isPinned) void requestCloseTab(activeTab.uri)
    },
    onUndo,
    onRedo,
  })

  if (!project) {
    return (
      <>
        <AppWelcomeScreen onBrowse={onOpenProject} onOpenPath={onOpenProjectPath} />
        <CommandPalette
          open={paletteOpen}
          onOpenChange={setPaletteOpen}
          extraCommands={paletteCommands}
          initialMode={paletteMode}
        />
        <WorkbenchToastBridge />
      </>
    )
  }

  return (
    <div className="bg-background text-foreground flex h-screen flex-col">
      <TitleBar
        onOpenProject={onOpenProject}
        onOpenProjectPath={onOpenProjectPath}
        onCloseProject={onCloseProject}
        onOpenPalette={() => openPalette('home')}
        onSaveAll={onSaveAll}
      />

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <ActivityBar />
          <SidebarArea />
          <ResizableHandle
            axis="horizontal"
            onResize={adjustSidebarWidth}
            onDoubleClick={resetSidebarWidth}
            ariaLabel="Resize sidebar"
          />
          <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              <EditorGroupsArea
                getDocument={getDocument}
                documentsRevision={documentsRevision}
                ensureDocumentOpen={ensureDocumentOpen}
                lspRegistry={lspRegistry}
                onChange={onChange}
                onSaveDocument={onSaveDocument}
              />
              {panelVisible ? (
                <>
                  <ResizableHandle
                    axis="vertical"
                    onResize={adjustPanelHeight}
                    onDoubleClick={resetPanelHeight}
                    ariaLabel="Resize bottom panel"
                  />
                  <PanelArea />
                </>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      <StatusBar appVersion={appVersion} onOpenPalette={() => openPalette('home')} />
      <WorkbenchToastBridge />
      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        extraCommands={paletteCommands}
        initialMode={paletteMode}
      />
    </div>
  )
}
