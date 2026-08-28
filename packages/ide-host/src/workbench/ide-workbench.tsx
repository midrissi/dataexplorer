import { Button } from '@4d/ui'
import { useCallback, useMemo, useState } from 'react'
import { useRecentProjects } from '../hooks/use-recent-projects'
import { useIdeShortcuts } from '../hooks/use-ide-shortcuts'
import { useIdeTranslation } from '../i18n/provider'
import { useIdeTheme } from '../providers/theme-provider'
import { ActivityBar } from './activity-bar'
import { AppearanceControls } from './appearance-controls'
import { CommandPalette, CommandPaletteTrigger, type PaletteCommand } from './command-palette'
import { EditorArea, type EditorAreaProps } from './editor-area'
import { PanelArea } from './panel-area'
import { OpenProjectMenu } from './open-project-menu'
import { ResizableHandle } from './resizable-handle'
import { SidebarArea } from './sidebar-area'
import { SettingsPanel } from './settings-panel'
import { StatusBar } from './status-bar'
import { TabBar } from './tab-bar'
import { WorkbenchToastBridge } from './toast-bridge'
import { useWorkbenchStore } from './workbench-store'

export interface IdeWorkbenchProps extends EditorAreaProps {
  onOpenProject: () => void
  onOpenProjectPath: (path: string) => void
  onSaveAll: () => void
}

export function IdeWorkbench({
  onOpenProject,
  onOpenProjectPath,
  onSaveAll,
  getDocument,
  documentsRevision,
  ensureDocumentOpen,
  lspRegistry,
  onChange,
  onSaveDocument,
}: IdeWorkbenchProps) {
  const { t } = useIdeTranslation()
  const { toggleTheme } = useIdeTheme()
  const project = useWorkbenchStore((s) => s.project)
  const activeSidebarView = useWorkbenchStore((s) => s.activeSidebarView)
  const activeTabUri = useWorkbenchStore((s) => s.activeTabUri)
  const tabs = useWorkbenchStore((s) => s.tabs)
  const togglePanel = useWorkbenchStore((s) => s.togglePanel)
  const panelVisible = useWorkbenchStore((s) => s.panelVisible)
  const adjustSidebarWidth = useWorkbenchStore((s) => s.adjustSidebarWidth)
  const adjustPanelHeight = useWorkbenchStore((s) => s.adjustPanelHeight)
  const resetSidebarWidth = useWorkbenchStore((s) => s.resetSidebarWidth)
  const resetPanelHeight = useWorkbenchStore((s) => s.resetPanelHeight)
  const closeTab = useWorkbenchStore((s) => s.closeTab)
  const executeCommand = useWorkbenchStore((s) => s.executeCommand)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const recents = useRecentProjects()

  const saveActive = useCallback(() => {
    const active = tabs.find((tab) => tab.uri.path === activeTabUri)
    if (active) void onSaveDocument(active.uri)
  }, [tabs, activeTabUri, onSaveDocument])

  const workbenchCommands = useMemo<PaletteCommand[]>(
    () => [
      {
        id: 'workbench.openProject',
        title: t('app.openProject'),
        category: t('commands.workbench'),
        run: onOpenProject,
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
        id: 'workbench.closeTab',
        title: t('workbench.closeTab'),
        category: t('commands.editor'),
        run: () => {
          const active = tabs.find((tab) => tab.uri.path === activeTabUri)
          if (active && !active.isPinned) closeTab(active.uri)
        },
        when: () => activeTabUri !== null,
      },
      {
        id: 'workbench.openSettings',
        title: 'Open Settings',
        category: t('commands.workbench'),
        run: () => useWorkbenchStore.getState().setActiveSidebarView('4d.preferences'),
      },
      {
        id: 'workbench.showOutput',
        title: 'Show Output',
        category: t('commands.workbench'),
        run: () => useWorkbenchStore.getState().setActivePanel('workbench.output'),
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
        id: 'workbench.explorerRefresh',
        title: 'Refresh Explorer',
        category: t('commands.explorer'),
        run: () => void executeCommand('4d.explorer.refresh'),
        when: () => project !== null,
      },
    ],
    [
      t,
      onOpenProject,
      onSaveAll,
      saveActive,
      tabs,
      activeTabUri,
      closeTab,
      togglePanel,
      toggleTheme,
      executeCommand,
      project,
    ],
  )

  const recentCommands = useMemo<PaletteCommand[]>(
    () =>
      recents.map((entry) => ({
        id: `workbench.openRecent.${entry.projectFilePath}`,
        title: entry.name,
        category: t('commands.recentProjects'),
        run: () => onOpenProjectPath(entry.projectFilePath),
      })),
    [recents, onOpenProjectPath, t],
  )

  const paletteCommands = useMemo(
    () => [...recentCommands, ...workbenchCommands],
    [recentCommands, workbenchCommands],
  )

  useIdeShortcuts({
    onOpenPalette: () => setPaletteOpen(true),
    onOpenProject,
    onSaveAll,
    onSaveActive: saveActive,
  })

  if (!project) {
    return (
      <>
        <div className="flex h-screen flex-col items-center justify-center gap-4 bg-background text-foreground">
          <h1 className="text-2xl font-semibold">{t('app.title')}</h1>
          <p className="text-muted-foreground">{t('app.noProject')}</p>
          <OpenProjectMenu
            variant="welcome"
            onBrowse={onOpenProject}
            onOpenPath={onOpenProjectPath}
          />
          <AppearanceControls className="mt-2" />
        </div>
        <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} extraCommands={paletteCommands} />
        <WorkbenchToastBridge />
      </>
    )
  }

  return (
    <div className="flex h-screen flex-col bg-background text-foreground">
      <header className="flex h-10 shrink-0 items-center gap-2 border-b border-border px-3">
        <OpenProjectMenu onBrowse={onOpenProject} onOpenPath={onOpenProjectPath} />
        <Button type="button" variant="ghost" size="sm" onClick={onSaveAll}>
          {t('workbench.saveAll')}
        </Button>
        <CommandPaletteTrigger onClick={() => setPaletteOpen(true)} />
        <span className="ml-auto truncate text-sm text-muted-foreground">{project.name}</span>
      </header>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <ActivityBar />
          {activeSidebarView === '4d.preferences' ? (
            <SettingsPanel />
          ) : (
            <>
              <SidebarArea />
              <ResizableHandle
                axis="horizontal"
                onResize={adjustSidebarWidth}
                onDoubleClick={resetSidebarWidth}
                ariaLabel="Resize sidebar"
              />
              <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                <TabBar getDocument={getDocument} />
                <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                  <EditorArea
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
            </>
          )}
        </div>
      </div>

      <StatusBar onOpenPalette={() => setPaletteOpen(true)} />
      <WorkbenchToastBridge />
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} extraCommands={paletteCommands} />
    </div>
  )
}
