import {
  Button,
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@4d/ui'
import {
  CircleDot,
  CircleOff,
  Eraser,
  ListX,
  LocateFixed,
  MoreHorizontal,
  Play,
  Server,
} from 'lucide-react'
import { useTranslation } from '~/i18n'
import { getFlowLocalRunBlockReason } from '~/lib/flows'
import type { FlowsDockTab } from '~/lib/flows/ui-state'
import {
  mobileMenuCollisionProps,
  mobileMenuContentClass,
  mobileMenuItemClass,
} from '~/lib/mobile-menu'
import { isMobileShell } from '~/lib/platform'
import { useActiveFlow, useFlowIsRunning, useFlowRun, useFlowsStore } from '~/store/flows'

const ICON_BTN = 'h-6 w-6 shrink-0 p-0 [&_svg]:h-3.5 [&_svg]:w-3.5'

/** Run / Run on server / clear (tab-aware) / follow step / deactivate breakpoints — dock tab header. */
export function FlowRunToolbar({ tab }: { tab: FlowsDockTab }) {
  const { t } = useTranslation()
  const mobile = isMobileShell()
  const run = useFlowRun()
  const doc = useActiveFlow()
  const running = useFlowIsRunning()
  const runSelected = useFlowsStore((s) => s.runSelected)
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
  const localRunBlockReason = getFlowLocalRunBlockReason(doc)
  const canRunLocal = localRunBlockReason == null
  const canStart =
    !running || status === 'done' || status === 'error' || status === 'cancelled' || !status

  if (mobile) {
    return (
      <div className="flex shrink-0 items-center gap-0.5">
        {canStart ? (
          <Button
            type="button"
            size="xs"
            variant="default"
            className={ICON_BTN}
            disabled={!canRunLocal}
            aria-label={canRunLocal ? t('flows.run') : t(localRunBlockReason)}
            onClick={() => runSelected()}
          >
            <Play />
          </Button>
        ) : null}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              size="xs"
              variant="ghost"
              className={cn(ICON_BTN, 'text-muted-foreground hover:text-foreground')}
              aria-label={t('flows.runControls')}
            >
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            side="top"
            className={mobileMenuContentClass()}
            {...mobileMenuCollisionProps}
          >
            {canStart ? (
              <DropdownMenuItem className={mobileMenuItemClass()} disabled>
                <Server className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                {t('flows.runOnServerComingSoon')}
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem className={mobileMenuItemClass()} onSelect={onClear}>
              <Eraser className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              {clearLabel}
            </DropdownMenuItem>
            {tab !== 'ai' ? (
              <DropdownMenuItem
                className={mobileMenuItemClass()}
                onSelect={() => setClearLogsBeforeRun(!clearLogsBeforeRun)}
              >
                <ListX className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                {clearLogsBeforeRun
                  ? t('flows.clearLogsBeforeRunOn')
                  : t('flows.clearLogsBeforeRunOff')}
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem
              className={mobileMenuItemClass()}
              onSelect={() => setFollowCurrentStep(!followCurrentStep)}
            >
              <LocateFixed className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              {followCurrentStep ? t('flows.unfollowCurrentStep') : t('flows.followCurrentStep')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className={mobileMenuItemClass()}
              onSelect={() => setBreakpointsActive(!breakpointsActive)}
            >
              {breakpointsActive ? (
                <CircleDot className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              ) : (
                <CircleOff className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              )}
              {breakpointsActive
                ? t('flows.deactivateBreakpoints')
                : t('flows.activateBreakpoints')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    )
  }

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
                    disabled
                    aria-label={t('flows.runOnServerComingSoon')}
                  >
                    <Server />
                  </Button>
                </span>
              </TooltipTrigger>
              <TooltipContent side="bottom">{t('flows.runOnServerComingSoon')}</TooltipContent>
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
                <ListX />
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
              {breakpointsActive ? <CircleDot /> : <CircleOff />}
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
