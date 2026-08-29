import {
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@4d/ui'
import {
  ChevronLeft,
  ChevronRight,
  MoreVertical,
  PanelBottom,
  RefreshCw,
  Save,
  Settings,
  Sparkles,
} from 'lucide-react'
import { useMemo } from 'react'
import { useIdeTranslation } from '../i18n/provider'
import { reloadIde } from '../lib/reload-ide'
import { useIdeTheme } from '../providers/theme-provider'
import { COMMAND_PALETTE_WIDTH_CLASS, CommandPaletteTrigger } from './command-palette'
import { OpenProjectMenu } from './open-project-menu'
import { useWorkbenchStore } from './workbench-store'

/**
 * Title bar height in CSS px. On macOS, Tauri’s `trafficLightPosition.y` is the
 * *extra* height under the traffic-light buttons (not their Y origin), so
 * native titlebar height ≈ buttonHeight(~14) + y. Keep this in sync with
 * `trafficLightPosition` in tauri.conf.json: 14 + 18 = 32.
 */
export const TITLE_BAR_HEIGHT_PX = 32

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.platform)

interface TitleBarProps {
  onOpenProject: () => void
  onOpenProjectPath: (path: string) => void
  onOpenPalette: () => void
  onSaveAll: () => void
}

function TitleBarIconButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  children: React.ReactNode
}) {
  return (
    <TooltipProvider delayDuration={400}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            disabled={disabled}
            className={cn(
              'inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors',
              'hover:bg-muted hover:text-foreground',
              'disabled:pointer-events-none disabled:opacity-35'
            )}
            aria-label={label}
            onClick={onClick}
          >
            {children}
          </button>
        </TooltipTrigger>
        <TooltipContent side="bottom">{label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}

export function TitleBar({
  onOpenProject,
  onOpenProjectPath,
  onOpenPalette,
  onSaveAll,
}: TitleBarProps) {
  const { t } = useIdeTranslation()
  const { toggleTheme, theme } = useIdeTheme()
  const tabs = useWorkbenchStore((s) => s.tabs)
  const activeTabUri = useWorkbenchStore((s) => s.activeTabUri)
  const setActiveTab = useWorkbenchStore((s) => s.setActiveTab)
  const togglePanel = useWorkbenchStore((s) => s.togglePanel)
  const panelVisible = useWorkbenchStore((s) => s.panelVisible)
  const setActiveSidebarView = useWorkbenchStore((s) => s.setActiveSidebarView)
  const project = useWorkbenchStore((s) => s.project)

  const activeIndex = useMemo(
    () => tabs.findIndex((tab) => tab.uri.path === activeTabUri),
    [tabs, activeTabUri]
  )
  const canGoBack = activeIndex > 0
  const canGoForward = activeIndex >= 0 && activeIndex < tabs.length - 1

  return (
    <header
      data-tauri-drag-region
      style={{ height: TITLE_BAR_HEIGHT_PX }}
      className={cn(
        'relative flex shrink-0 items-center border-border border-b bg-background',
        isMac ? 'pr-1 pl-[72px]' : 'px-1.5'
      )}
    >
      <div className="z-10 flex h-full items-center gap-px">
        <OpenProjectMenu onBrowse={onOpenProject} onOpenPath={onOpenProjectPath} />
        <TitleBarIconButton label={t('workbench.togglePanel')} onClick={() => togglePanel()}>
          <PanelBottom className={cn('size-3.5', panelVisible && 'text-foreground')} />
        </TitleBarIconButton>
        <TitleBarIconButton
          label={t('workbench.previousTab')}
          disabled={!canGoBack}
          onClick={() => {
            const prev = tabs[activeIndex - 1]
            if (prev) setActiveTab(prev.uri)
          }}
        >
          <ChevronLeft className="size-3.5" />
        </TitleBarIconButton>
        <TitleBarIconButton
          label={t('workbench.nextTab')}
          disabled={!canGoForward}
          onClick={() => {
            const next = tabs[activeIndex + 1]
            if (next) setActiveTab(next.uri)
          }}
        >
          <ChevronRight className="size-3.5" />
        </TitleBarIconButton>
      </div>

      <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-24">
        <div
          data-command-palette-anchor
          className={cn('pointer-events-auto', COMMAND_PALETTE_WIDTH_CLASS)}
        >
          <CommandPaletteTrigger onClick={onOpenPalette} />
        </div>
      </div>

      <div className="z-10 ml-auto flex h-full items-center gap-px">
        {project ? (
          <span className="mr-1 hidden max-w-[100px] truncate text-[10px] text-muted-foreground leading-none sm:inline">
            {project.name}
          </span>
        ) : null}
        <TitleBarIconButton label={t('workbench.ai')} onClick={() => setActiveSidebarView('4d.ai')}>
          <Sparkles className="size-3.5" />
        </TitleBarIconButton>
        <TitleBarIconButton
          label={`${t('workbench.reload')} (${isMac ? '⇧⌘R' : 'Ctrl+Shift+R'})`}
          onClick={() => void reloadIde()}
        >
          <RefreshCw className="size-3.5" />
        </TitleBarIconButton>
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              aria-label={t('workbench.more')}
            >
              <MoreVertical className="size-3.5" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuItem onClick={onSaveAll}>
              <Save className="mr-2 size-3.5" />
              {t('workbench.saveAll')}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setActiveSidebarView('4d.preferences')}>
              <Settings className="mr-2 size-3.5" />
              {t('palette.openSettings')}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => toggleTheme()}>
              {theme === 'dark' ? t('appearance.lightMode') : t('appearance.darkMode')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => void reloadIde()}>
              <RefreshCw className="mr-2 size-3.5" />
              {t('workbench.reload')}
              <DropdownMenuShortcut>{isMac ? '⇧⌘R' : 'Ctrl+Shift+R'}</DropdownMenuShortcut>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
