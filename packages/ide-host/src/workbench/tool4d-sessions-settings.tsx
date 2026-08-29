import type { LspSessionInfo } from '@4d/ide-extension-api'
import { Button } from '@4d/ui'
import { useCallback, useEffect, useState } from 'react'
import { useIdeTranslation } from '../i18n/provider'
import { useNativeBridge } from '../providers/native-bridge-context'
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

export function Tool4dSessionsSettings() {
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

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-semibold text-lg">{t('tool4d.sessionsTitle')}</h2>
        <p className="mt-1 text-muted-foreground text-sm">{t('tool4d.sessionsDescription')}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={loading}
          onClick={() => void refresh()}
        >
          {t('tool4d.sessionsRefresh')}
        </Button>
        {canStart ? (
          <Button
            type="button"
            size="sm"
            disabled={loading || !project}
            title={!project ? t('tool4d.sessionsStartHint') : undefined}
            onClick={() => void startSession()}
          >
            {t('tool4d.sessionsStart')}
          </Button>
        ) : null}
        <Button
          type="button"
          variant="destructive"
          size="sm"
          disabled={loading || sessions.length === 0}
          onClick={() => void stopAll()}
        >
          {t('tool4d.sessionsStopAll')}
        </Button>
      </div>

      {error ? <p className="text-destructive text-sm">{error}</p> : null}

      {sessions.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t('tool4d.sessionsEmpty')}</p>
      ) : (
        <ul className="divide-y rounded-md border">
          {sessions.map((session) => {
            const isCurrent =
              currentProjectPath !== null &&
              normalizeProjectPath(session.projectFilePath) ===
                normalizeProjectPath(currentProjectPath)
            return (
              <li key={session.sessionId} className="flex items-start gap-3 px-3 py-2 text-sm">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{basename(session.projectFilePath)}</span>
                    {isCurrent ? (
                      <span className="rounded bg-primary/10 px-1.5 py-0.5 text-primary text-xs">
                        {t('tool4d.sessionsCurrent')}
                      </span>
                    ) : null}
                    <span
                      className={
                        session.alive ? 'text-muted-foreground text-xs' : 'text-destructive text-xs'
                      }
                    >
                      {session.alive ? t('tool4d.sessionsRunning') : t('tool4d.sessionsDead')}
                    </span>
                  </div>
                  <p className="truncate text-muted-foreground text-xs">
                    {session.projectFilePath}
                  </p>
                  <p className="text-muted-foreground text-xs">
                    {t('tool4d.sessionsPort', { port: String(session.port) })}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={loading}
                  onClick={() => void stopSession(session.sessionId)}
                >
                  {t('tool4d.sessionsStop')}
                </Button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
