import { getWidgetRenderPropsFromResult, type WidgetMode, WidgetRenderer } from '@4djs/ai-widgets'
import type { ChatActivityStep } from '@4djs/assistant/core'
import { useMemo } from 'react'
import '@4djs/ai-widgets/styles.css'

function resolveHostWidgetMode(): WidgetMode {
  if (typeof document === 'undefined') return 'light'
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light'
}

export function ChatMessageWidgets({ steps }: { steps: ChatActivityStep[] }) {
  const widgets = useMemo(() => {
    const next: Array<
      NonNullable<ReturnType<typeof getWidgetRenderPropsFromResult>> & { key: string }
    > = []
    for (const step of steps) {
      if (step.error || step.status === 'active') continue
      const props = getWidgetRenderPropsFromResult(step.result)
      if (!props) continue
      next.push({
        ...props,
        mode: props.mode ?? resolveHostWidgetMode(),
        key: step.id,
      })
    }
    return next
  }, [steps])

  if (widgets.length === 0) return null

  return (
    <div className="space-y-2">
      {widgets.map(({ key, ...widget }) => (
        <WidgetRenderer key={key} {...widget} />
      ))}
    </div>
  )
}
