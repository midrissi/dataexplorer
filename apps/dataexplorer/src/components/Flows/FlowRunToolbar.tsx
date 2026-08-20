import { Button } from '@4d/ui'
import { Pause, Play, SkipForward, Square } from 'lucide-react'
import { useEffect } from 'react'
import { useTranslation } from '~/i18n'
import { flowRequiresClientRunner } from '~/lib/flows'
import { useActiveFlow, useFlowIsRunning, useFlowRun, useFlowsStore } from '~/store/flows'

export function FlowRunToolbar() {
  const { t } = useTranslation()
  const run = useFlowRun()
  const doc = useActiveFlow()
  const running = useFlowIsRunning()
  const runSelected = useFlowsStore((s) => s.runSelected)
  const runSelectedOnServer = useFlowsStore((s) => s.runSelectedOnServer)
  const refreshServerRunner = useFlowsStore((s) => s.refreshServerRunner)
  const serverRunnerAvailable = useFlowsStore((s) => s.serverRunnerAvailable)
  const pauseRun = useFlowsStore((s) => s.pauseRun)
  const resumeRun = useFlowsStore((s) => s.resumeRun)
  const stopRun = useFlowsStore((s) => s.stopRun)
  const stepRun = useFlowsStore((s) => s.stepRun)
  const status = run?.status
  const needsClient = doc ? flowRequiresClientRunner(doc) : true
  const canServer = serverRunnerAvailable === true && !needsClient

  useEffect(() => {
    void refreshServerRunner()
  }, [refreshServerRunner])

  return (
    <div className="flex flex-wrap items-center gap-1 border-border/60 border-b bg-muted/15 px-2 py-1.5">
      {!running || status === 'done' || status === 'error' || status === 'cancelled' || !status ? (
        <>
          <Button
            type="button"
            size="sm"
            className="h-7 gap-1 text-xs"
            onClick={() => runSelected()}
          >
            <Play className="h-3.5 w-3.5" />
            {t('flows.run')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 gap-1 text-xs"
            disabled={!canServer}
            title={canServer ? undefined : t('flows.runOnServerUnavailable')}
            onClick={() => void runSelectedOnServer()}
          >
            {t('flows.runOnServer')}
          </Button>
        </>
      ) : null}
      {status === 'running' || status === 'pausing' ? (
        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="h-7 gap-1 text-xs"
          onClick={pauseRun}
        >
          <Pause className="h-3.5 w-3.5" />
          {t('flows.pause')}
        </Button>
      ) : null}
      {status === 'paused' ? (
        <Button type="button" size="sm" className="h-7 gap-1 text-xs" onClick={resumeRun}>
          <Play className="h-3.5 w-3.5" />
          {t('flows.resume')}
        </Button>
      ) : null}
      {running ? (
        <>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 gap-1 text-xs"
            onClick={stepRun}
          >
            <SkipForward className="h-3.5 w-3.5" />
            {t('flows.step')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="destructive"
            className="h-7 gap-1 text-xs"
            onClick={stopRun}
          >
            <Square className="h-3.5 w-3.5" />
            {t('flows.stop')}
          </Button>
        </>
      ) : null}
      {run ? (
        <span className="ml-2 text-[11px] text-muted-foreground" aria-live="polite">
          {status === 'running' || status === 'pausing'
            ? t('flows.statusRunning')
            : status === 'paused'
              ? t('flows.statusPaused')
              : status === 'done'
                ? t('flows.statusDone')
                : status === 'error'
                  ? t('flows.statusError')
                  : status === 'cancelled'
                    ? t('flows.statusCancelled')
                    : status}
          {' · '}
          {t('flows.stepProgress', {
            completed: run.completed,
            total: run.total,
          })}
          {run.currentNodeName ? ` · ${run.currentNodeName}` : ''}
        </span>
      ) : null}
    </div>
  )
}
