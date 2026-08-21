import { Button, cn, Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@4d/ui'
import { Ban, Eraser, ListRestart, LocateFixed, Play, Server } from 'lucide-react'
import { useEffect } from 'react'
import { useTranslation } from '~/i18n'
import { flowRequiresClientRunner, getFlowLocalRunBlockReason } from '~/lib/flows'
import type { FlowsDockTab } from '~/lib/flows/ui-state'
import { useActiveFlow, useFlowIsRunning, useFlowRun, useFlowsStore } from '~/store/flows'

const ICON_BTN = 'h-6 w-6 shrink-0 p-0 [&_svg]:h-3.5 [&_svg]:w-3.5'

/** Run / Run on server / clear (tab-aware) / follow step / deactivate breakpoints — dock tab header. */
export function FlowRunToolbar({ tab }: { tab: FlowsDockTab }) {
  const { t } = useTranslation()
  const run = useFlowRun()
  const doc = useActiveFlow()
  const running = useFlowIsRunning()
  const runSelected = useFlowsStore((s) => s.runSelected)
  const runSelectedOnServer = useFlowsStore((s) => s.runSelectedOnServer)
  const refreshServerRunner = useFlowsStore((s) => s.refreshServerRunner)
  const serverRunnerAvailable = useFlowsStore((s) => s.serverRunnerAvailable)
  const breakpointsActive = useFlowsStore((s) => s.breakpointsActive)
  const setBreakpointsActive = useFlowsStore((s) => s.setBreakpointsActive)
  const followCurrentStep = useFlowsStore((s) => s.followCurrentStep)
  const setFollowCurrentStep = useFlowsStore((s) => s.setFollowCurrentStep)
  const clearLogsBeforeRun = useFlowsStore((s) => s.clearLogsBeforeRun)
  const setClearLogsBeforeRun = useFlowsStore((s) => s.setClearLogsBeforeRun)
  const clearLogs = useFlowsStore((s) => s.clearLogs)
  const clearAiChat = useFlowsStore((s) => s.clearAiChat)
  const clearLabel = tab === 'ai' ? t('flows.clearAiChat') : t('flows.clearLogs')
  const onClear = () => {
    if (tab === 'ai') clearAiChat()
    else clearLogs()
  }
  const status = run?.status
  const needsClient = doc ? flowRequiresClientRunner(doc) : true
  const canServer = serverRunnerAvailable === true && !needsClient
  const localRunBlockReason = getFlowLocalRunBlockReason(doc)
  const canRunLocal = localRunBlockReason == null
  const canStart =
    !running || status === 'done' || status === 'error' || status === 'cancelled' || !status

  useEffect(() => {
    void refreshServerRunner()
  }, [refreshServerRunner])

  return (
    <TooltipProvider delayDuration={300}>
      <div className="ml-auto flex shrink-0 items-center gap-0.5">
        {canStart ? (
          <>
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="inline-flex">
                  <Button
                    type="button"
                    size="xs"
                    variant="default"
                    className={ICON_BTN}
                    disabled={!canRunLocal}
                    aria-label={t('flows.run')}
                    onClick={() => runSelected()}
                  >
                    <Play />
                  </Button>
                </span>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                {canRunLocal ? t('flows.run') : t(localRunBlockReason)}
              </TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="inline-flex">
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    className={ICON_BTN}
                    disabled={!canServer}
                    aria-label={t('flows.runOnServer')}
                    onClick={() => void runSelectedOnServer()}
                  >
                    <Server />
                  </Button>
                </span>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                {canServer ? t('flows.runOnServer') : t('flows.runOnServerUnavailable')}
              </TooltipContent>
            </Tooltip>
          </>
        ) : null}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              size="xs"
              variant="ghost"
              className={cn(ICON_BTN, 'text-muted-foreground hover:text-foreground')}
              aria-label={clearLabel}
              onClick={onClear}
            >
              <Eraser />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom">{clearLabel}</TooltipContent>
        </Tooltip>
        {tab !== 'ai' ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                size="xs"
                variant="ghost"
                className={cn(
                  ICON_BTN,
                  'text-muted-foreground hover:text-foreground',
                  clearLogsBeforeRun && 'text-primary hover:text-primary'
                )}
                aria-label={
                  clearLogsBeforeRun
                    ? t('flows.clearLogsBeforeRunOn')
                    : t('flows.clearLogsBeforeRunOff')
                }
                aria-pressed={clearLogsBeforeRun}
                onClick={() => setClearLogsBeforeRun(!clearLogsBeforeRun)}
              >
                <ListRestart />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              {clearLogsBeforeRun
                ? t('flows.clearLogsBeforeRunOnHint')
                : t('flows.clearLogsBeforeRunOffHint')}
            </TooltipContent>
          </Tooltip>
        ) : null}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              size="xs"
              variant="ghost"
              className={cn(
                ICON_BTN,
                'text-muted-foreground hover:text-foreground',
                followCurrentStep && 'text-primary hover:text-primary'
              )}
              aria-label={
                followCurrentStep ? t('flows.unfollowCurrentStep') : t('flows.followCurrentStep')
              }
              aria-pressed={followCurrentStep}
              onClick={() => setFollowCurrentStep(!followCurrentStep)}
            >
              <LocateFixed />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            {followCurrentStep
              ? t('flows.unfollowCurrentStepHint')
              : t('flows.followCurrentStepHint')}
          </TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              size="xs"
              variant="ghost"
              className={cn(
                ICON_BTN,
                'text-muted-foreground hover:text-foreground',
                !breakpointsActive && 'text-amber-600 hover:text-amber-600 dark:text-amber-400'
              )}
              aria-label={
                breakpointsActive
                  ? t('flows.deactivateBreakpoints')
                  : t('flows.activateBreakpoints')
              }
              aria-pressed={!breakpointsActive}
              onClick={() => setBreakpointsActive(!breakpointsActive)}
            >
              <Ban />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            {breakpointsActive
              ? t('flows.deactivateBreakpointsHint')
              : t('flows.activateBreakpointsHint')}
          </TooltipContent>
        </Tooltip>
      </div>
    </TooltipProvider>
  )
}
