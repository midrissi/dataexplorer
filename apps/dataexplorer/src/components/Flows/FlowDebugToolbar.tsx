import { Button, cn, Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@4d/ui'
import { Pause, Play, SkipForward, Square } from 'lucide-react'
import { useTranslation } from '~/i18n'
import { useFlowIsRunning, useFlowRun, useFlowsStore } from '~/store/flows'

const ICON_BTN =
  'h-5 w-5 shrink-0 p-0 text-muted-foreground hover:text-foreground [&_svg]:h-3 [&_svg]:w-3'

/** Icon-only resume / step / stop — console header (breakpoints toggle lives in dock header). */
export function FlowDebugToolbar() {
  const { t } = useTranslation()
  const run = useFlowRun()
  const running = useFlowIsRunning()
  const pauseRun = useFlowsStore((s) => s.pauseRun)
  const resumeRun = useFlowsStore((s) => s.resumeRun)
  const stopRun = useFlowsStore((s) => s.stopRun)
  const stepRun = useFlowsStore((s) => s.stepRun)
  const status = run?.status

  if (!running || !run || !status) return null

  return (
    <TooltipProvider delayDuration={300}>
      <div
        className="flex shrink-0 items-center gap-0.5"
        role="toolbar"
        aria-label={t('flows.title')}
      >
        {status === 'running' || status === 'pausing' ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                size="xs"
                variant="ghost"
                className={ICON_BTN}
                aria-label={t('flows.pause')}
                onClick={pauseRun}
              >
                <Pause />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">{t('flows.pause')}</TooltipContent>
          </Tooltip>
        ) : null}
        {status === 'paused' ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                size="xs"
                variant="ghost"
                className={cn(ICON_BTN, 'text-primary hover:text-primary')}
                aria-label={t('flows.resume')}
                onClick={resumeRun}
              >
                <Play />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">{t('flows.resume')}</TooltipContent>
          </Tooltip>
        ) : null}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              size="xs"
              variant="ghost"
              className={ICON_BTN}
              aria-label={t('flows.step')}
              onClick={stepRun}
            >
              <SkipForward />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom">{t('flows.step')}</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              size="xs"
              variant="ghost"
              className={cn(ICON_BTN, 'hover:text-destructive')}
              aria-label={t('flows.stop')}
              onClick={stopRun}
            >
              <Square />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom">{t('flows.stop')}</TooltipContent>
        </Tooltip>
      </div>
    </TooltipProvider>
  )
}

/** Compact status line for the console header while a run is active. */
export function FlowDebugStatus() {
  const { t } = useTranslation()
  const run = useFlowRun()
  const running = useFlowIsRunning()
  const status = run?.status

  if (!running || !run || !status) return null

  return (
    <span
      className="min-w-0 truncate text-[11px] text-muted-foreground leading-none"
      aria-live="polite"
    >
      {status === 'running' || status === 'pausing'
        ? t('flows.statusRunning')
        : status === 'paused'
          ? t('flows.statusPaused')
          : status === 'stopping'
            ? t('flows.statusCancelled')
            : status}
      {' · '}
      {t('flows.stepProgress', {
        completed: run.completed,
        total: run.total,
      })}
      {run.currentNodeName ? ` · ${run.currentNodeName}` : ''}
    </span>
  )
}
