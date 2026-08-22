import { cn } from '@4d/ui'
import { isMobileShell } from '~/lib/platform'
import { useFlowIsRunning, useFlowRun } from '~/store/flows'
import { FlowRunProgress } from './FlowRunProgress'

/** Compact status line for the console header while a run is active. */
export function FlowDebugStatus() {
  const run = useFlowRun()
  const running = useFlowIsRunning()
  const mobile = isMobileShell()
  const status = run?.status

  if (!running || !run || !status) return null

  return (
    <FlowRunProgress
      run={run}
      compact={mobile}
      className={cn('min-w-0 flex-1', !mobile && 'max-w-xs')}
    />
  )
}
