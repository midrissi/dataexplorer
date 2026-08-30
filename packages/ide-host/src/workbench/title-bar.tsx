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
import { ChevronLeft, ChevronRight, FolderX, MoreVertical, RefreshCw, Save } from 'lucide-react'
import { useMemo } from 'react'
import { useIdeTranslation } from '../i18n/provider'
import { reloadIde } from '../lib/reload-ide'
import { useIdeTheme } from '../providers/theme-provider'
import {
  navigateEditorBack,
  navigateEditorForward,
  useEditorNavigationState,
} from '../services/editor-navigation'
import { resolveContributionLabel } from '../services/extension-i18n'
import { COMMAND_PALETTE_WIDTH_CLASS, CommandPaletteTrigger } from './command-palette'
import { resolveManifestIcon } from './extension-manager-icons'
import { EXTENSIONS_TAB_PATH } from './extensions-tab'
import { OpenProjectMenu } from './open-project-menu'
import { SETTINGS_TAB_PATH } from './settings-tab'
import { useWorkbenchStore } from './workbench-store'

/**
 * Title bar height in CSS px. On macOS, Tauri’s `trafficLightPosition.y` is the
 * *extra* height under the traffic-light buttons (not their Y origin), so
 * native titlebar height ≈ buttonHeight(~14) + y. Keep this in sync with
 * `trafficLightPosition` in tauri.conf.json: 14 + 18 = 32.
 */
export const TITLE_BAR_HEIGHT_PX = 32

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.platform)

/** Native macOS traffic lights exist only in the Tauri overlay window — not in the browser. */
function hasMacTrafficLights(): boolean {
  return isMac && typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
}

interface TitleBarProps {
  onOpenProject: () => void
  onOpenProjectPath: (path: string) => void
  onCloseProject: () => void
  onOpenPalette: () => void
  onSaveAll: () => void
}

function TitleBarIconButton({
  label,
  onClick,
  disabled,
  active,
  children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  active?: boolean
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
              'disabled:pointer-events-none disabled:opacity-35',
              active && 'bg-muted text-foreground'
            )}
            aria-label={label}
            aria-pressed={active || undefined}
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

function isTitleBarItemActive(itemId: string, activeTabPath: string | null): boolean {
  if (itemId === '4d.preferences') return activeTabPath === SETTINGS_TAB_PATH
  if (itemId === '4d.extensions') return activeTabPath === EXTENSIONS_TAB_PATH
  return false
}

export function TitleBar({
  onOpenProject,
  onOpenProjectPath,
  onCloseProject,
  onOpenPalette,
  onSaveAll,
}: TitleBarProps) {
  const { t } = useIdeTranslation()
  const { toggleTheme, theme } = useIdeTheme()
  const manifests = useWorkbenchStore((s) => s.manifests)
  const executeCommand = useWorkbenchStore((s) => s.executeCommand)
  const activeTabUri = useWorkbenchStore((s) => s.activeTabUri)
  const { canGoBack, canGoForward } = useEditorNavigationState()

  const titleBarActions = useMemo(() => {
    return manifests
      .flatMap((m) =>
        (m.contributes.titleBar ?? []).map((item) => ({
          ...item,
          extensionId: m.id,
        }))
      )
      .filter((item) => (item.alignment ?? 'right') === 'right')
      .slice()
      .sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0))
  }, [manifests])

  return (
    <header
      data-tauri-drag-region
      style={{ height: TITLE_BAR_HEIGHT_PX }}
      className={cn(
        'relative flex shrink-0 items-center border-border border-b bg-background',
        hasMacTrafficLights() ? 'pr-1 pl-[88px]' : 'px-1.5'
      )}
    >
      <div className="z-10 flex h-full items-center gap-px">
        <OpenProjectMenu
          onBrowse={onOpenProject}
          onOpenPath={onOpenProjectPath}
          onCloseProject={onCloseProject}
        />
        <TitleBarIconButton
          label={t('workbench.navigateBack')}
          disabled={!canGoBack}
          onClick={() => {
            void navigateEditorBack()
          }}
        >
          <ChevronLeft className="size-3.5" />
        </TitleBarIconButton>
        <TitleBarIconButton
          label={t('workbench.navigateForward')}
          disabled={!canGoForward}
          onClick={() => {
            void navigateEditorForward()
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
        {titleBarActions.map((item) => {
          const Icon = resolveManifestIcon(item.icon)
          const label = resolveContributionLabel(item.extensionId, item.title)
          const active = isTitleBarItemActive(item.id, activeTabUri)
          return (
            <TitleBarIconButton
              key={item.id}
              label={label}
              active={active}
              onClick={() => {
                void executeCommand(item.command)
              }}
            >
              <Icon className="size-3.5" />
            </TitleBarIconButton>
          )
        })}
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
            <DropdownMenuItem onClick={onCloseProject}>
              <FolderX className="mr-2 size-3.5" />
              {t('app.closeProject')}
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
