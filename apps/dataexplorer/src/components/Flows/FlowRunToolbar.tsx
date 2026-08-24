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
  ChevronDown,
  ChevronsDownUp,
  CircleDot,
  CircleOff,
  Eraser,
  FlaskConical,
  ListTree,
  ListX,
  LocateFixed,
  MoreHorizontal,
  Pause,
  Play,
  Server,
  SkipForward,
  Square,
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

/** Run / pause / resume / step / stop plus clear, follow step, breakpoints — dock tab header. */
export function FlowRunToolbar({ tab }: { tab: FlowsDockTab }) {
  const { t } = useTranslation()
  const mobile = isMobileShell()
  const run = useFlowRun()
  const doc = useActiveFlow()
  const running = useFlowIsRunning()
  const runSelected = useFlowsStore((s) => s.runSelected)
  const pauseRun = useFlowsStore((s) => s.pauseRun)
  const resumeRun = useFlowsStore((s) => s.resumeRun)
  const stopRun = useFlowsStore((s) => s.stopRun)
  const stepRun = useFlowsStore((s) => s.stepRun)
  const breakpointsActive = useFlowsStore((s) => s.breakpointsActive)
  const setBreakpointsActive = useFlowsStore((s) => s.setBreakpointsActive)
  const followCurrentStep = useFlowsStore((s) => s.followCurrentStep)
  const setFollowCurrentStep = useFlowsStore((s) => s.setFollowCurrentStep)
  const clearLogsBeforeRun = useFlowsStore((s) => s.clearLogsBeforeRun)
  const setClearLogsBeforeRun = useFlowsStore((s) => s.setClearLogsBeforeRun)
  const clearLogs = useFlowsStore((s) => s.clearLogs)
  const collapseLogs = useFlowsStore((s) => s.collapseLogs)
  const clearAiChat = useFlowsStore((s) => s.clearAiChat)
  const clearLabel = tab === 'ai' ? t('flows.clearAiChat') : t('flows.clearLogs')
  const collapseLabel = t('flows.collapseLogs')
  const hasLogs = Boolean(run?.log?.length)
  const onClear = () => {
    if (tab === 'ai') clearAiChat()
    else clearLogs()
  }
  const status = run?.status
  const localRunBlockReason = getFlowLocalRunBlockReason(doc)
  const canRunLocal = localRunBlockReason == null
  const canStart =
    !running || status === 'done' || status === 'error' || status === 'cancelled' || !status
  const paused = status === 'paused'
  const stopping = status === 'stopping'

  const primaryControl = canStart ? (
    <Button
      type="button"
      size="xs"
      variant="outline"
      className={cn(
        ICON_BTN,
        !mobile && 'rounded-r-none',
        'border-border bg-transparent text-primary shadow-none hover:bg-transparent hover:text-primary'
      )}
      disabled={!canRunLocal}
      aria-label={canRunLocal ? t('flows.run') : t(localRunBlockReason)}
      onClick={() => runSelected()}
    >
      <Play className="fill-none" />
    </Button>
  ) : paused ? (
    <Button
      type="button"
      size="xs"
      variant="ghost"
      className={cn(ICON_BTN, 'text-primary hover:text-primary')}
      aria-label={t('flows.resume')}
      onClick={resumeRun}
    >
      <Play className="fill-none" />
    </Button>
  ) : (
    <Button
      type="button"
      size="xs"
      variant="ghost"
      className={ICON_BTN}
      aria-label={t('flows.pause')}
      disabled={stopping || status === 'pausing'}
      onClick={pauseRun}
    >
      <Pause />
    </Button>
  )

  const stepControl = (
    <Button
      type="button"
      size="xs"
      variant="ghost"
      className={cn(ICON_BTN, 'text-muted-foreground hover:text-foreground')}
      aria-label={t('flows.step')}
      disabled={canStart || stopping}
      onClick={stepRun}
    >
      <SkipForward />
    </Button>
  )

  const stopControl = (
    <Button
      type="button"
      size="xs"
      variant="ghost"
      className={cn(ICON_BTN, 'text-muted-foreground hover:text-destructive')}
      aria-label={t('flows.stop')}
      disabled={canStart || stopping}
      onClick={stopRun}
    >
      <Square />
    </Button>
  )

  const dryRunMenuItem = (
    <DropdownMenuItem
      className={mobile ? mobileMenuItemClass() : undefined}
      disabled={!canRunLocal}
      onSelect={() => runSelected(undefined, { dryRun: true })}
    >
      <FlaskConical className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      {t('flows.dryRun')}
    </DropdownMenuItem>
  )

  const verboseMenuItem = (
    <DropdownMenuItem
      className={mobile ? mobileMenuItemClass() : undefined}
      disabled={!canRunLocal}
      onSelect={() => runSelected(undefined, { verbose: true })}
    >
      <ListTree className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      {t('flows.verbose')}
    </DropdownMenuItem>
  )

  const dryRunVerboseMenuItem = (
    <DropdownMenuItem
      className={mobile ? mobileMenuItemClass() : undefined}
      disabled={!canRunLocal}
      onSelect={() => runSelected(undefined, { dryRun: true, verbose: true })}
    >
      <ListTree className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      {`${t('flows.verbose')} · ${t('flows.dryRun')}`}
    </DropdownMenuItem>
  )

  const startSplit =
    canStart && !mobile ? (
      <div className="inline-flex">
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="inline-flex">{primaryControl}</span>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            {canRunLocal ? t('flows.run') : t(localRunBlockReason)}
          </TooltipContent>
        </Tooltip>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              size="xs"
              variant="outline"
              className={cn(
                ICON_BTN,
                '-ml-px rounded-l-none border-border bg-transparent text-muted-foreground shadow-none',
                'hover:bg-transparent hover:text-foreground',
                'data-[state=open]:bg-transparent data-[state=open]:text-foreground'
              )}
              disabled={!canRunLocal}
              aria-label={t('flows.dryRun')}
              title={t('flows.dryRunHint')}
            >
              <ChevronDown className="h-3 w-3" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="bottom">
            {dryRunMenuItem}
            {verboseMenuItem}
            {dryRunVerboseMenuItem}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    ) : (
      primaryControl
    )

  if (mobile) {
    return (
      <div className="flex shrink-0 items-center gap-0.5">
        {primaryControl}
        {stepControl}
        {stopControl}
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
            {canStart ? dryRunMenuItem : null}
            {canStart ? verboseMenuItem : null}
            {canStart ? dryRunVerboseMenuItem : null}
            {canStart ? (
              <DropdownMenuItem className={mobileMenuItemClass()} disabled>
                <Server className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                {t('flows.runOnServerComingSoon')}
              </DropdownMenuItem>
            ) : null}
            {tab !== 'ai' ? (
              <DropdownMenuItem
                className={mobileMenuItemClass()}
                disabled={!hasLogs}
                onSelect={() => collapseLogs()}
              >
                <ChevronsDownUp className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                {collapseLabel}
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
          startSplit
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="inline-flex">{primaryControl}</span>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              {paused ? t('flows.resume') : t('flows.pause')}
            </TooltipContent>
          </Tooltip>
        )}
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="inline-flex">{stepControl}</span>
          </TooltipTrigger>
          <TooltipContent side="bottom">{t('flows.step')}</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="inline-flex">{stopControl}</span>
          </TooltipTrigger>
          <TooltipContent side="bottom">{t('flows.stop')}</TooltipContent>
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
        {tab !== 'ai' ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                size="xs"
                variant="ghost"
                className={cn(ICON_BTN, 'text-muted-foreground hover:text-foreground')}
                aria-label={collapseLabel}
                disabled={!hasLogs}
                onClick={() => collapseLogs()}
              >
                <ChevronsDownUp />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">{collapseLabel}</TooltipContent>
          </Tooltip>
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
