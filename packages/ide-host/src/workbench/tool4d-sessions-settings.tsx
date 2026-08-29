import type { LspSessionInfo } from '@4d/ide-extension-api'
import { Button, cn } from '@4d/ui'
import { Cpu } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useIdeTranslation } from '../i18n/provider'
import { useNativeBridge } from '../providers/native-bridge-context'
import { SettingsChrome, SettingsChromeRow } from './settings-chrome'
import { useWorkbenchStore } from './workbench-store'

const START_TOOL4D_SESSION = '4d.lsp.startSession'

function normalizeProjectPath(path: string): string {
  return path.replace(/\\/g, '/')
}

function basename(path: string): string {
  const normalized = path.replace(/\\/g, '/')
  const index = normalized.lastIndexOf('/')
  return index >= 0 ? normalized.slice(index + 1) : normalized
}

export function Tool4dSessionsSettings({
  showHeading = true,
}: {
  /** When false, omit page heading (nested under tool4d settings). */
  showHeading?: boolean
}) {
  const { t } = useIdeTranslation()
  const bridge = useNativeBridge()
  const project = useWorkbenchStore((state) => state.project)
  const executeCommand = useWorkbenchStore((state) => state.executeCommand)
  const [sessions, setSessions] = useState<LspSessionInfo[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (!bridge) return
    setLoading(true)
    setError(null)
    try {
      const next = await bridge.lspListSessions()
      setSessions(next)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setLoading(false)
    }
  }, [bridge])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const currentProjectPath = project?.projectFilePath ?? null
  const hasAliveCurrentSession =
    currentProjectPath !== null &&
    sessions.some(
      (session) =>
        session.alive &&
        normalizeProjectPath(session.projectFilePath) === normalizeProjectPath(currentProjectPath)
    )
  const canStart = Boolean(project) && !hasAliveCurrentSession

  async function stopSession(sessionId: string) {
    if (!bridge) return
    await bridge.lspStop(sessionId)
    await refresh()
  }

  async function stopAll() {
    if (!bridge) return
    await bridge.lspStopAll()
    await refresh()
  }

  async function startSession() {
    setLoading(true)
    setError(null)
    try {
      await executeCommand(START_TOOL4D_SESSION)
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setLoading(false)
    }
  }

  if (!bridge) {
    return <p className="text-muted-foreground text-sm">{t('tool4d.sessionsUnavailable')}</p>
  }

  const actions = (
    <div className="flex shrink-0 items-center gap-1">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-6 px-2 text-[11px] text-muted-foreground"
        disabled={loading}
        onClick={() => void refresh()}
      >
        {t('tool4d.sessionsRefresh')}
      </Button>
      {canStart ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-6 px-2 text-[11px]"
          disabled={loading || !project}
          title={!project ? t('tool4d.sessionsStartHint') : undefined}
          onClick={() => void startSession()}
        >
          {t('tool4d.sessionsStart')}
        </Button>
      ) : null}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-6 px-2 text-[11px] text-destructive hover:text-destructive"
        disabled={loading || sessions.length === 0}
        onClick={() => void stopAll()}
      >
        {t('tool4d.sessionsStopAll')}
      </Button>
    </div>
  )

  return (
    <SettingsChrome
      heading={showHeading ? t('tool4d.sessionsTitle') : undefined}
      description={showHeading ? t('tool4d.sessionsDescription') : undefined}
      icon={Cpu}
      panelTitle={t('tool4d.sessionsPanel')}
      count={sessions.length}
      headerExtra={actions}
      footer={error ? <p className="text-[11px] text-destructive">{error}</p> : undefined}
    >
      {sessions.length === 0 ? (
        <p className="px-2 py-3 text-[11px] text-muted-foreground">{t('tool4d.sessionsEmpty')}</p>
      ) : (
        sessions.map((session) => {
          const isCurrent =
            currentProjectPath !== null &&
            normalizeProjectPath(session.projectFilePath) ===
              normalizeProjectPath(currentProjectPath)
          return (
            <SettingsChromeRow
              key={session.sessionId}
              className="flex items-start gap-2 hover:bg-muted/35"
            >
              <span
                className={cn(
                  'mt-1 h-8 w-0.5 shrink-0 rounded-full',
                  session.alive ? 'bg-primary' : 'bg-destructive/70'
                )}
                aria-hidden
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="truncate font-medium text-[11px]">
                    {basename(session.projectFilePath)}
                  </span>
                  {isCurrent ? (
                    <span className="inline-flex h-4 items-center rounded border border-primary/30 bg-primary/10 px-1 font-semibold text-[9px] text-primary uppercase tracking-wide">
                      {t('tool4d.sessionsCurrent')}
                    </span>
                  ) : null}
                  <span
                    className={cn(
                      'text-[10px]',
                      session.alive ? 'text-muted-foreground' : 'text-destructive'
                    )}
                  >
                    {session.alive ? t('tool4d.sessionsRunning') : t('tool4d.sessionsDead')}
                  </span>
                </div>
                <p className="mt-0.5 truncate font-mono text-[10px] text-muted-foreground/80">
                  {session.projectFilePath}
                </p>
                <p className="text-[10px] text-muted-foreground">
                  {t('tool4d.sessionsPort', { port: String(session.port) })}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 shrink-0 px-2 text-[11px]"
                disabled={loading}
                onClick={() => void stopSession(session.sessionId)}
              >
                {t('tool4d.sessionsStop')}
              </Button>
            </SettingsChromeRow>
          )
        })
      )}
    </SettingsChrome>
  )
}
