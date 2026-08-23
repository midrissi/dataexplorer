import { type ChatActivityStep, isInteractiveChatTool } from '@4djs/assistant/core'

export function isWaitingInteractiveStep(step: ChatActivityStep): boolean {
  return isInteractiveChatTool(step.name) && step.status === 'active'
}

export function waitingInteractiveStepId(steps: ChatActivityStep[]): string | null {
  return steps.find(isWaitingInteractiveStep)?.id ?? null
}

export function toggleExpandedStepId(current: string | null, stepId: string): string | null {
  return current === stepId ? null : stepId
}

/** Panel starts collapsed; open when the user must answer an interactive tool. */
export function shouldOpenTracePanel(steps: ChatActivityStep[], currentlyOpen: boolean): boolean {
  if (waitingInteractiveStepId(steps)) return true
  return currentlyOpen
}
