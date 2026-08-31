import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@4d/ui'
import { ChevronDown, Plus, SquareSplitHorizontal, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useIdeTranslation } from '../../i18n/provider'
import { useNativeBridge } from '../../providers/native-bridge-context'
import { getIdeHostEnvironment } from '../../services/extension-environment'
import { resolveContributionLabel } from '../../services/extension-i18n'
import { useTerminalStore } from './terminal-store'

const UNIX_SHELL_CANDIDATES = ['/bin/zsh', '/bin/bash', '/bin/sh', '/usr/bin/fish', '/bin/fish']
const WIN_SHELL_CANDIDATES = ['powershell.exe', 'pwsh.exe', 'cmd.exe']

function detectedShellCandidates(): string[] {
  if (typeof navigator !== 'undefined' && /Win/i.test(navigator.platform)) {
    return WIN_SHELL_CANDIDATES
  }
  return UNIX_SHELL_CANDIDATES
}

export function TerminalToolbar() {
  const { t } = useIdeTranslation()
  const bridge = useNativeBridge()
  const activeSessionId = useTerminalStore((s) => s.activeSessionId)
  const sessions = useTerminalStore((s) => s.sessions)
  const spawnSession = useTerminalStore((s) => s.spawnSession)
  const killActiveSession = useTerminalStore((s) => s.killActiveSession)
  const listContributedProfiles = useTerminalStore((s) => s.listContributedProfiles)
  const resolveProfileSpawn = useTerminalStore((s) => s.resolveProfileSpawn)
  const active = activeSessionId ? sessions.get(activeSessionId) : undefined
  const [detectedShells, setDetectedShells] = useState<string[]>([])
  const isDesktop = getIdeHostEnvironment() === 'desktop'

  useEffect(() => {
    if (!isDesktop) return
    let cancelled = false
    void (async () => {
      const candidates = detectedShellCandidates()
      const isWin = typeof navigator !== 'undefined' && /Win/i.test(navigator.platform)
      if (isWin) {
        if (!cancelled) setDetectedShells(candidates)
        return
      }
      const found: string[] = []
      for (const path of candidates) {
        try {
          if (bridge && (await bridge.exists(path))) found.push(path)
        } catch {
          // ignore
        }
      }
      if (!cancelled) setDetectedShells(found)
    })()
    return () => {
      cancelled = true
    }
  }, [bridge, isDesktop])

  const newDefault = useCallback(() => {
    void spawnSession({})
  }, [spawnSession])

  const newWithShell = useCallback(
    (shell: string) => {
      void spawnSession({ shell })
    },
    [spawnSession]
  )

  const newWithProfile = useCallback(
    async (profileId: string) => {
      const resolved = await resolveProfileSpawn(profileId)
      await spawnSession({
        name: resolved.name,
        shell: resolved.shell,
        args: resolved.args,
        cwd: resolved.cwd,
      })
    },
    [resolveProfileSpawn, spawnSession]
  )

  const splitActive = useCallback(() => {
    void spawnSession({ split: true })
  }, [spawnSession])

  const profiles = listContributedProfiles()

  return (
    <div className="flex h-8 shrink-0 items-center justify-between gap-2 bg-muted/20 px-2">
      <p className="min-w-0 truncate font-medium text-muted-foreground text-xs">
        {active?.title ?? t('terminal.emptyTitle')}
      </p>
      <TooltipProvider>
        <div className="flex shrink-0 items-center gap-0.5">
          <DropdownMenu>
            <div className="flex items-center">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-6 rounded-r-none"
                    aria-label={t('terminal.new')}
                    disabled={!isDesktop}
                    onClick={newDefault}
                  >
                    <Plus className="size-3.5" aria-hidden />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="top">{t('terminal.new')}</TooltipContent>
              </Tooltip>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-6 rounded-l-none border-border/60 border-l"
                  aria-label={t('terminal.newWithProfile')}
                  disabled={!isDesktop}
                >
                  <ChevronDown className="size-3" aria-hidden />
                </Button>
              </DropdownMenuTrigger>
            </div>
            <DropdownMenuContent align="end" className="min-w-[12rem]">
              <DropdownMenuLabel>{t('terminal.groupDefault')}</DropdownMenuLabel>
              <DropdownMenuItem onSelect={newDefault}>
                {t('terminal.defaultShell')}
              </DropdownMenuItem>
              {detectedShells.length > 0 ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel>{t('terminal.groupDetected')}</DropdownMenuLabel>
                  <DropdownMenuGroup>
                    {detectedShells.map((shell) => (
                      <DropdownMenuItem key={shell} onSelect={() => newWithShell(shell)}>
                        {shell}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuGroup>
                </>
              ) : null}
              {profiles.length > 0 ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel>{t('terminal.groupExtensions')}</DropdownMenuLabel>
                  <DropdownMenuGroup>
                    {profiles.map((profile) => (
                      <DropdownMenuItem
                        key={profile.id}
                        onSelect={() => void newWithProfile(profile.id)}
                      >
                        {resolveContributionLabel(profile.extensionId, profile.title)}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuGroup>
                </>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-6"
                aria-label={t('terminal.split')}
                disabled={!isDesktop || !activeSessionId}
                onClick={splitActive}
              >
                <SquareSplitHorizontal className="size-3.5" aria-hidden />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top">{t('terminal.split')}</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-6"
                aria-label={t('terminal.kill')}
                disabled={!activeSessionId}
                onClick={() => void killActiveSession()}
              >
                <Trash2 className="size-3.5" aria-hidden />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top">{t('terminal.kill')}</TooltipContent>
          </Tooltip>
        </div>
      </TooltipProvider>
    </div>
  )
}
