import {
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@4d/ui'
import {
  FileDown,
  FileText,
  FolderTree,
  GitBranch,
  Info,
  List,
  MoreHorizontal,
  PanelBottom,
  Play,
  Send,
  Settings,
  Terminal,
  Variable,
} from 'lucide-react'
import { AiTasksFooterControl } from '~/components/AiActions/AiTasksFooterControl'
import { AppearanceControls } from '~/components/AppearanceControls'
import { EnvSwitcher } from '~/components/Environments/EnvSwitcher'
import { FlowsFooterControl } from '~/components/Flows/FlowsFooterControl'
import { MobileDockButton } from '~/components/MobileDockButton'
import { OnlineStatusFooterControl } from '~/components/OnlineStatusFooterControl'
import { useAssistantLlmConfigured } from '~/hooks/useAssistantLlmConfigured'
import { useTranslation } from '~/i18n'
import { emitOpenAboutDialog } from '~/lib/about-dialog'
import {
  mobileMenuCollisionProps,
  mobileMenuContentClass,
  mobileMenuHeaderClass,
  mobileMenuItemClass,
} from '~/lib/mobile-menu'
import { isModClick } from '~/lib/mod-click'
import { useConsoleStore } from '~/store/console'
import { useSettingsStore } from '~/store/settings'
import { RELEASE_NOTES_STATIC_ID, useTabsStore } from '~/store/tabs'

/** Connected-shell footer dock for the mobile app. */
export function MobileAppFooter() {
  const { t } = useTranslation()
  const aiConfigured = useAssistantLlmConfigured()
  const consoleOpen = useSettingsStore((s) => s.consoleOpen)
  const bottomPanelTab = useSettingsStore((s) => s.bottomPanelTab)
  const toggleConsoleOpen = useSettingsStore((s) => s.toggleConsoleOpen)
  const toggleTerminalOpen = useSettingsStore((s) => s.toggleTerminalOpen)
  const consoleErrorCount = useConsoleStore((state) => state.errorCount)
  const consoleWarnCount = useConsoleStore((state) => state.warnCount)
  const openMethodExecutorTab = useTabsStore((state) => state.openMethodExecutorTab)
  const openHttpClientTab = useTabsStore((state) => state.openHttpClientTab)
  const openFlowsTab = useTabsStore((state) => state.openFlowsTab)
  const openRestExportBuilderTab = useTabsStore((state) => state.openRestExportBuilderTab)
  const openSettingsTab = useTabsStore((state) => state.openSettingsTab)
  const openStaticTab = useTabsStore((state) => state.openStaticTab)

  const consoleBadge = consoleErrorCount + consoleWarnCount > 0

  return (
    <footer
      className={cn(
        'border-border/60 bg-background/95 relative z-20 shrink-0 border-t backdrop-blur-sm',
        'pt-1 pb-[max(0.375rem,var(--app-safe-bottom))]'
      )}
    >
      <div className="flex justify-center px-1.5 pb-1 empty:hidden">
        <OnlineStatusFooterControl />
      </div>
      <nav
        className="mx-auto flex w-full max-w-lg flex-nowrap items-stretch gap-0.5 px-1.5"
        aria-label={t('layout.footerNavAria')}
      >
        <div className="min-w-0 flex-1">
          <MobileDockButton
            label={t('console.title')}
            pressed={consoleOpen && bottomPanelTab === 'console'}
            onClick={toggleConsoleOpen}
            aria-label={
              consoleOpen && bottomPanelTab === 'console' ? t('console.close') : t('console.open')
            }
            className="relative"
          >
            <PanelBottom className="h-5 w-5" />
            {consoleBadge ? (
              <span
                className="bg-destructive absolute top-1.5 right-[28%] h-2 w-2 rounded-full"
                aria-hidden
              />
            ) : null}
          </MobileDockButton>
        </div>

        <div className="min-w-0 flex-1">
          <MobileDockButton
            label={t('terminal.title')}
            pressed={consoleOpen && bottomPanelTab === 'terminal'}
            onClick={toggleTerminalOpen}
            aria-label={
              consoleOpen && bottomPanelTab === 'terminal'
                ? t('terminal.close')
                : t('terminal.open')
            }
          >
            <Terminal className="h-5 w-5" />
          </MobileDockButton>
        </div>

        <div className="min-w-0 flex-1">
          <EnvSwitcher side="top" align="center" size="sm" dock />
        </div>

        {aiConfigured ? (
          <div className="min-w-0 flex-1">
            <AiTasksFooterControl dock />
          </div>
        ) : null}
        <div className="min-w-0 flex-1">
          <FlowsFooterControl />
        </div>

        <div className="min-w-0 flex-1">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <MobileDockButton label={t('layout.tools')} aria-label={t('layout.toolsAria')}>
                <MoreHorizontal className="h-5 w-5" />
              </MobileDockButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="center"
              side="top"
              className={mobileMenuContentClass()}
              {...mobileMenuCollisionProps}
            >
              <DropdownMenuLabel className={mobileMenuHeaderClass('text-sm')}>
                {t('layout.tools')}
              </DropdownMenuLabel>
              <DropdownMenuItem
                className={mobileMenuItemClass()}
                onClick={(event) =>
                  openMethodExecutorTab(undefined, { forceNew: isModClick(event) })
                }
              >
                <Play className="text-muted-foreground h-4 w-4 shrink-0" aria-hidden />
                {t('tabs.methodExecutor')}
              </DropdownMenuItem>
              <DropdownMenuItem
                className={mobileMenuItemClass()}
                onClick={(event) => openHttpClientTab(undefined, { forceNew: isModClick(event) })}
              >
                <Send className="text-muted-foreground h-4 w-4 shrink-0" aria-hidden />
                {t('tabs.httpClient')}
              </DropdownMenuItem>
              <DropdownMenuItem
                className={mobileMenuItemClass()}
                onClick={(event) => openFlowsTab({ forceNew: isModClick(event) })}
              >
                <GitBranch className="text-muted-foreground h-4 w-4 shrink-0" aria-hidden />
                {t('tabs.flows')}
              </DropdownMenuItem>
              <DropdownMenuItem
                className={mobileMenuItemClass()}
                onClick={(event) => openRestExportBuilderTab({ forceNew: isModClick(event) })}
              >
                <FileDown className="text-muted-foreground h-4 w-4 shrink-0" aria-hidden />
                {t('tabs.restExport')}
              </DropdownMenuItem>
              <DropdownMenuItem
                className={mobileMenuItemClass()}
                onClick={(event) =>
                  useTabsStore.getState().openEnvironmentsTab({ forceNew: isModClick(event) })
                }
              >
                <Variable className="text-muted-foreground h-4 w-4 shrink-0" aria-hidden />
                {t('tabs.environments')}
              </DropdownMenuItem>
              <DropdownMenuItem
                className={mobileMenuItemClass()}
                onClick={(event) =>
                  useTabsStore.getState().openListsTab({ forceNew: isModClick(event) })
                }
              >
                <List className="text-muted-foreground h-4 w-4 shrink-0" aria-hidden />
                {t('tabs.lists')}
              </DropdownMenuItem>
              <DropdownMenuItem
                className={mobileMenuItemClass()}
                onClick={(event) =>
                  useTabsStore.getState().openTrustedFoldersTab({ forceNew: isModClick(event) })
                }
              >
                <FolderTree className="text-muted-foreground h-4 w-4 shrink-0" aria-hidden />
                {t('tabs.trustedFolders')}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className={mobileMenuItemClass()} onClick={() => openSettingsTab()}>
                <Settings className="text-muted-foreground h-4 w-4 shrink-0" aria-hidden />
                {t('layout.settings')}
              </DropdownMenuItem>
              <DropdownMenuItem
                className={mobileMenuItemClass()}
                onClick={() => openStaticTab(RELEASE_NOTES_STATIC_ID)}
              >
                <FileText className="text-muted-foreground h-4 w-4 shrink-0" aria-hidden />
                <span className="min-w-0 flex-1">{t('layout.releaseNotes')}</span>
                <span className="text-muted-foreground shrink-0 font-mono text-xs">
                  v{__APP_VERSION__}
                </span>
              </DropdownMenuItem>
              <DropdownMenuItem
                className={mobileMenuItemClass()}
                onClick={() => emitOpenAboutDialog()}
              >
                <Info className="text-muted-foreground h-4 w-4 shrink-0" aria-hidden />
                {t('desktopMenu.about', { appName: t('app.title') })}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="min-w-0 flex-1">
          <AppearanceControls variant="menu" side="top" align="center" />
        </div>
      </nav>
    </footer>
  )
}
