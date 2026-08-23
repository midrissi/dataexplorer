import { getWidgetRenderPropsFromResult } from '@4djs/ai-widgets'
import type { ChatActivityStep } from '@4djs/assistant/core'

export function isWidgetActivityStep(step: ChatActivityStep): boolean {
  if (step.error || step.status === 'active') return false
  return Boolean(getWidgetRenderPropsFromResult(step.result))
}
