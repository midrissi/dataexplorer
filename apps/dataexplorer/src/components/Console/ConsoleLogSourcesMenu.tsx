import {
  Button,
  cn,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@4d/ui'
import { FolderOpen, Globe, Logs, ScrollText } from 'lucide-react'
import { useTranslation } from '~/i18n'
import { logSourcesCheckState, nextLogSourcesEnabled } from '~/lib/console-log-sources'
import { isMobileShell } from '~/lib/platform'
import { useSettingsStore } from '~/store/settings'
import { ConsoleLogSourceRow } from './ConsoleLogSourceRow'

export function ConsoleLogSourcesMenu() {
  const { t } = useTranslation()
  const mobile = isMobileShell()
  const logNetwork = useSettingsStore((state) => state.logNetwork)
  const logFilesystem = useSettingsStore((state) => state.logFilesystem)
  const logConsole = useSettingsStore((state) => state.logConsole)
  const setLogNetwork = useSettingsStore((state) => state.setLogNetwork)
  const setLogFilesystem = useSettingsStore((state) => state.setLogFilesystem)
  const setLogConsole = useSettingsStore((state) => state.setLogConsole)

  const flags = [logNetwork, logFilesystem, logConsole]
  const allState = logSourcesCheckState(flags)
  const enabledCount = flags.filter(Boolean).length
  const label = t('console.logSources')
  const countLabel = t('console.logSourcesCount', { on: enabledCount, total: flags.length })
  const triggerLabel = allState === true ? label : countLabel

  const setAll = (on: boolean) => {
    setLogNetwork(on)
    setLogFilesystem(on)
    setLogConsole(on)
  }

  return (
    <DropdownMenu modal={false}>
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className={cn(
                  mobile ? 'h-9 w-9' : 'h-6 w-6',
                  allState !== true && 'bg-accent text-accent-foreground'
                )}
                aria-label={triggerLabel}
              >
                <Logs className="h-3.5 w-3.5" aria-hidden />
              </Button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent side="top">{triggerLabel}</TooltipContent>
        </Tooltip>
      </TooltipProvider>
      <DropdownMenuContent align="end" className="min-w-56 p-1">
        <div className="flex items-baseline justify-between gap-2 px-2 py-1">
          <DropdownMenuLabel className="p-0">{label}</DropdownMenuLabel>
          <span className="text-[10px] text-muted-foreground tabular-nums">{countLabel}</span>
        </div>
        <DropdownMenuCheckboxItem
          className="font-medium"
          checked={allState}
          onCheckedChange={() => setAll(nextLogSourcesEnabled(allState))}
        >
          {t('console.logSourcesEnableAll')}
        </DropdownMenuCheckboxItem>
        <DropdownMenuSeparator />
        <ConsoleLogSourceRow checked={logNetwork} onCheckedChange={setLogNetwork} icon={Globe}>
          {t('console.logNetwork')}
        </ConsoleLogSourceRow>
        <ConsoleLogSourceRow
          checked={logFilesystem}
          onCheckedChange={setLogFilesystem}
          icon={FolderOpen}
        >
          {t('console.logFilesystem')}
        </ConsoleLogSourceRow>
        <ConsoleLogSourceRow checked={logConsole} onCheckedChange={setLogConsole} icon={ScrollText}>
          {t('console.logConsole')}
        </ConsoleLogSourceRow>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
