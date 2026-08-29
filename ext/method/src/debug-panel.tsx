import type { ViewPaneProps } from '@4d/ide-extension-api'
import { useExtensionTranslation } from '@4d/ide-host'
import { Button } from '@4d/ui'
import { useState } from 'react'

export function DebugPanel(_props: ViewPaneProps) {
  const t = useExtensionTranslation('4d.method')
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [stack, setStack] = useState<string[]>([])

  const start = () => {
    void window.dispatchEvent(new CustomEvent('ide-command', { detail: { id: '4d.debug.start' } }))
    setSessionId('debug-session')
    setStack(['MainMethod', 'DataStore.new'])
  }

  const stop = () => {
    void window.dispatchEvent(new CustomEvent('ide-command', { detail: { id: '4d.debug.stop' } }))
    setSessionId(null)
    setStack([])
  }

  return (
    <div className="flex h-full flex-col p-2 text-xs">
      <div className="mb-2 flex gap-2">
        <Button type="button" size="sm" onClick={start} disabled={!!sessionId}>
          {t('debug.attach')}
        </Button>
        <Button type="button" size="sm" variant="secondary" onClick={stop} disabled={!sessionId}>
          {t('debug.stop')}
        </Button>
        <Button type="button" size="sm" variant="ghost" disabled={!sessionId}>
          {t('debug.stepOver')}
        </Button>
        <Button type="button" size="sm" variant="ghost" disabled={!sessionId}>
          {t('debug.stepIn')}
        </Button>
      </div>
      <div className="font-medium text-muted-foreground">{t('debug.callStack')}</div>
      <ul className="mt-1 space-y-1">
        {stack.map((frame) => (
          <li key={frame} className="rounded bg-muted px-2 py-1 font-mono">
            {frame}
          </li>
        ))}
      </ul>
    </div>
  )
}
